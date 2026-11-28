"""Run Pladin locally with SQLite, Vite and a disposable n8n container.

Works on Windows (Docker Desktop) and Linux. On Windows the n8n container
publishes 127.0.0.1:5678 and reaches the host through host.docker.internal;
on Linux it uses host networking. macOS is not currently supported by the
host-network path used here.
"""

import argparse
import json
import os
import secrets
import shutil
import signal
import subprocess as sp
import sys
import tempfile
import time
from datetime import datetime, timedelta
from http.client import RemoteDisconnected
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend/pladin_frontend"
IMAGE = "docker.n8n.io/n8nio/n8n:stable"
WINDOWS = os.name == "nt"
MACOS = sys.platform == "darwin"
DOCKER = shutil.which("docker") or "docker"
NPM = shutil.which("npm.cmd" if WINDOWS else "npm") or "npm"
# From inside the n8n container, host.docker.internal reaches the host on
# Windows and macOS. Linux uses host networking and loopback.
HOST_ALIAS = "127.0.0.1" if sys.platform.startswith("linux") else "host.docker.internal"
N8N_HOST = "http://127.0.0.1:5678"
OLLAMA_CONTAINER = "pladin-ollama"
OLLAMA_MODEL = "qwen2.5:3b"


def ensure_ollama():
    """Start the existing model container before exposing AI-backed webhooks."""
    result = sp.run(
        [DOCKER, "inspect", "--format", "{{.State.Running}}", OLLAMA_CONTAINER],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        raise RuntimeError(
            f"Falta el contenedor {OLLAMA_CONTAINER}; configúralo antes de iniciar Pladin."
        )
    if result.stdout.strip() != "true":
        sp.run([DOCKER, "start", OLLAMA_CONTAINER], check=True, stdout=sp.DEVNULL)
    for _ in range(75):
        try:
            with urlopen("http://127.0.0.1:11434/api/tags", timeout=2) as response:
                if response.status == 200:
                    models = json.loads(response.read()).get("models", [])
                    if any(item.get("name") == OLLAMA_MODEL for item in models):
                        return
                    raise RuntimeError(
                        f"Falta el modelo {OLLAMA_MODEL}; ejecuta "
                        f"docker exec {OLLAMA_CONTAINER} ollama pull {OLLAMA_MODEL}."
                    )
        except (URLError, TimeoutError, ConnectionError):
            time.sleep(0.4)
    raise RuntimeError(
        f"Ollama no responde en 127.0.0.1:11434; revisa docker logs {OLLAMA_CONTAINER}."
    )



def python_bin() -> str:
    """Prefer the project virtualenv, whatever the current interpreter is."""
    for candidate in (ROOT / ".venv/Scripts/python.exe", ROOT / ".venv/bin/python"):
        if candidate.exists():
            return str(candidate)
    return sys.executable


def request(url, key=None, payload=None):
    headers = {"Content-Type": "application/json"}
    if key:
        headers["X-API-Key"] = key
    req = Request(
        url,
        headers=headers,
        data=json.dumps(payload).encode() if payload is not None else None,
    )
    with urlopen(req, timeout=5) as response:
        return json.load(response)


def wait(url, *, protected=False, attempts=300):
    for _ in range(attempts):
        try:
            req = Request(
                url,
                data=b"{}" if protected else None,
                headers={"Content-Type": "application/json"},
            )
            with urlopen(req, timeout=1):
                if not protected:
                    return
        except HTTPError as e:
            if protected and e.code in (401, 403):
                return
        except (TimeoutError, URLError, RemoteDisconnected, ConnectionError):
            pass
        time.sleep(0.4)
    raise RuntimeError(
        f"Servicio no disponible tras {attempts} intentos: {url}. "
        "Revisa que Docker siga ejecutándose con `docker ps` y consulta "
        "los logs del contenedor n8n indicado por el script."
    )


def seed(api, key):
    base = api + "/api/v1"
    today = datetime.now(ZoneInfo("America/Guayaquil")).date()
    affected = today + timedelta(days=(7 - today.weekday()) % 7)
    end = affected + timedelta(days=9)
    name = f"Parcial sintético · {affected.isoformat()}"
    existing = request(base + "/parciales", key)
    if any(p["nombre"] == name for p in existing):
        return
    partial = request(
        base + "/parciales",
        key,
        {
            "nombre": name,
            "fecha_inicio": today.isoformat(),
            "fecha_fin": end.isoformat(),
        },
    )
    weeks = request(base + f"/parciales/{partial['id']}/semanas", key)
    batch = []
    for offset, title, tipo in [
        (0, "Taller de cinemática", "clase"),
        (0, "Ejercicios de vectores", "tarea"),
        (1, "Laboratorio de movimiento", "clase"),
        (3, "Tutoría de física", "tutoria"),
    ]:
        day = (affected + timedelta(days=offset)).isoformat()
        week = next(w for w in weeks if w["fecha_inicio"] <= day <= w["fecha_fin"])
        batch.append(
            {
                "semana_id": week["id"],
                "titulo": title,
                "tipo": tipo,
                "fecha": day,
                "aula": "Aula de práctica",
            }
        )
    request(base + "/actividades/importar", key, {"actividades": batch, "confirmar": True})
    print(
        f"Parcial sintético guardado en SQLite: {partial['id']}; fecha para replanificar: {affected}",
        flush=True,
    )


def local_webhooks(n8n_host):
    return {
        "replanificar": f"{n8n_host}/webhook/pladin-replanificar",
        "vista-previa-documentos": f"{n8n_host}/webhook/pladin-vista-previa",
        "chatbot": f"{n8n_host}/webhook/pladin-chatbot",
        "reporte": f"{n8n_host}/webhook/pladin-reporte",
        "generar-semana": f"{n8n_host}/webhook/pladin-generar-semana",
    }


def local_flow_ids():
    return {
        "replanificar": "pladinLocalReplan01",
        "chatbot": "pladinLocalChat01",
        "reporte": "pladinLocalReport01",
        "vista-previa-documentos": "pladinLocalImport01",
        "generar-semana": "pladinLocalWeekly01",
    }


def load_flows(backend_url, ollama_url, flow_ids):
    """Patch loopback URLs so the n8n container can reach the host services."""
    replacements = {
        "http://127.0.0.1:8000": backend_url,
        "http://localhost:8000": backend_url,
        "http://127.0.0.1:11434": ollama_url,
        "http://localhost:11434": ollama_url,
    }
    flows = []
    for slug, flow_id in flow_ids.items():
        flow = json.loads((ROOT / f"n8n/{slug}.json").read_text(encoding="utf-8"))
        flow["id"] = flow_id
        text = json.dumps(flow, ensure_ascii=False)
        for old, new in replacements.items():
            text = text.replace(old, new)
        flows.append(json.loads(text))
    return flows


def spawn(cmd, cwd, env):
    kwargs = {"cwd": cwd, "env": env}
    if WINDOWS:
        kwargs["creationflags"] = sp.CREATE_NEW_PROCESS_GROUP
    else:
        kwargs["start_new_session"] = True
    return sp.Popen(cmd, **kwargs)


def stop(proc):
    if proc.poll() is not None:
        return
    if WINDOWS:
        sp.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            check=False,
            stdout=sp.DEVNULL,
            stderr=sp.DEVNULL,
        )
        try:
            proc.wait(timeout=10)
        except sp.TimeoutExpired:
            proc.kill()
    else:
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            return
        try:
            proc.wait(timeout=10)
        except sp.TimeoutExpired:
            proc.kill()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=ROOT / "data/pladin.sqlite3")
    parser.add_argument(
        "--seed", action="store_true", help="carga actividades sintéticas por la API"
    )
    args = parser.parse_args()
    if MACOS:
        raise SystemExit(
            "Este script todavía no admite macOS. Usa Linux o Windows con Docker Desktop."
        )
    if not WINDOWS:
        signal.signal(
            signal.SIGTERM, lambda *_: (_ for _ in ()).throw(SystemExit(0))
        )

    if sp.run([DOCKER, "info"], check=False, capture_output=True).returncode != 0:
        raise SystemExit(
            "Docker no está en ejecución. Inicia Docker Desktop o el daemon de Docker."
        )
    ensure_ollama()

    db = args.db.expanduser().resolve()
    api, web = "http://127.0.0.1:8000", "http://127.0.0.1:5173"
    hooks = local_webhooks(N8N_HOST)
    replan_hook = hooks["replanificar"]
    import_hook = hooks["vista-previa-documentos"]
    chat_hook = hooks["chatbot"]
    report_hook = hooks["reporte"]
    weekly_hook = hooks["generar-semana"]
    db.parent.mkdir(parents=True, exist_ok=True)
    key, hook_key = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    name = "pladin-local-" + secrets.token_hex(4)
    children = []
    started = False
    docker = [
        DOCKER,
        "run",
        "--rm",
        "-v",
        f"{name}:/home/node/.n8n",
        "-e",
        "N8N_DIAGNOSTICS_ENABLED=false",
        "-e",
        "N8N_VERSION_NOTIFICATIONS_ENABLED=false",
        "-e",
        "GENERIC_TIMEZONE=America/Guayaquil",
        "-e",
        "TZ=America/Guayaquil",
    ]
    if not sys.platform.startswith("linux"):
        docker += ["-p", "127.0.0.1:5678:5678"]
    else:
        docker += ["--network", "host"]
    try:
        with tempfile.TemporaryDirectory(prefix="pladin-n8n-") as path:
            temp = Path(path)
            # Only Docker's mapped directory can access these short-lived credentials.
            try:
                temp.chmod(0o755)
            except OSError:
                pass
            flow_ids = local_flow_ids()
            flows = load_flows(
                f"http://{HOST_ALIAS}:8000",
                f"http://{HOST_ALIAS}:11434",
                flow_ids,
            )
            creds = []
            for i, (node_type, header, value) in enumerate(
                [
                    ("webhook", "X-Pladin-Webhook-Key", hook_key),
                    ("httpRequest", "X-API-Key", key),
                ]
            ):
                cid = f"pladinLocalAuth0{i}"
                creds.append(
                    {
                        "id": cid,
                        "name": cid,
                        "type": "httpHeaderAuth",
                        "data": {"name": header, "value": value},
                    }
                )
                for n in (node for flow in flows for node in flow["nodes"]):
                    if n["type"].endswith("." + node_type) and (
                        node_type == "webhook"
                        or n["parameters"].get("genericAuthType") == "httpHeaderAuth"
                    ):
                        n["credentials"] = {"httpHeaderAuth": {"id": cid, "name": cid}}
            (temp / "credentials.json").write_text(json.dumps(creds), encoding="utf-8")
            (temp / "workflow.json").write_text(
                json.dumps(flows, ensure_ascii=False), encoding="utf-8"
            )
            mount = f"{temp.as_posix()}:/setup:ro"
            for cmd in [
                ("import:credentials", "--input=/setup/credentials.json"),
                ("import:workflow", "--input=/setup/workflow.json"),
                *(
                    ("publish:workflow", f"--id={flow_id}")
                    for flow_id in flow_ids.values()
                ),
            ]:
                sp.run(
                    [*docker, "-v", mount, IMAGE, *cmd],
                    check=True,
                    stdout=sp.DEVNULL,
                )
        listen = "0.0.0.0" if not sys.platform.startswith("linux") else "127.0.0.1"
        sp.run(
            [
                *docker,
                "-d",
                "--name",
                name,
                "-e",
                f"N8N_LISTEN_ADDRESS={listen}",
                IMAGE,
            ],
            check=True,
            stdout=sp.DEVNULL,
        )
        started = True
        py = python_bin()
        env = {
            **os.environ,
            "PLADIN_API_KEY": key,
            "PLADIN_DB_PATH": str(db),
            "PLADIN_N8N_REPLAN_URL": replan_hook,
            "PLADIN_N8N_REPLAN_KEY": hook_key,
            "PLADIN_N8N_CHAT_URL": chat_hook,
            "PLADIN_N8N_GENERAR_URL": weekly_hook,
            "PLADIN_N8N_WORKFLOW_KEY": hook_key,
            "PLADIN_WHATSAPP_ENABLED": "false",
        }
        children.append(
            spawn(
                [
                    py,
                    "-m",
                    "uvicorn",
                    "backend.main:app",
                    "--reload",
                    "--reload-dir",
                    str(ROOT / "backend"),
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8000",
                ],
                ROOT,
                env,
            )
        )
        wait(api + "/health")
        wait(replan_hook, protected=True)
        wait(import_hook, protected=True)
        wait(chat_hook, protected=True)
        wait(report_hook, protected=True)
        wait(weekly_hook, protected=True)
        if args.seed:
            from seed_demo_data import seed_demo_data

            seed_demo_data(db)
        if not (FRONT / "node_modules").exists():
            print("Instalando dependencias del frontend (npm ci)…", flush=True)
            sp.run([NPM, "ci"], cwd=FRONT, check=True)
        children.append(
            spawn(
                [NPM, "run", "dev", "--", "--port", "5173", "--strictPort"],
                FRONT,
                {
                    **env,
                    "PLADIN_API_URL": api,
                    "PLADIN_N8N_IMPORT_URL": import_hook,
                    "PLADIN_N8N_IMPORT_KEY": hook_key,
                    "PLADIN_N8N_CHAT_URL": chat_hook,
                    "PLADIN_N8N_REPORT_URL": report_hook,
                    "PLADIN_N8N_GENERAR_URL": weekly_hook,
                    "PLADIN_N8N_WORKFLOW_KEY": hook_key,
                },
            )
        )
        wait(web + "/profesor/planificaciones")
        print(
            f"Pladin: {web}/profesor/planificaciones · SQLite: {db}",
            flush=True,
        )
        print(
            "n8n: http://127.0.0.1:5678 · Chatbot requiere Ollama en 127.0.0.1:11434",
            flush=True,
        )
        while all(proc.poll() is None for proc in children):
            time.sleep(1)
    finally:
        for proc in children:
            stop(proc)
        if started:
            sp.run(
                [DOCKER, "rm", "-f", name],
                check=False,
                stdout=sp.DEVNULL,
                stderr=sp.DEVNULL,
            )
        sp.run(
            [DOCKER, "volume", "rm", name],
            check=False,
            stdout=sp.DEVNULL,
            stderr=sp.DEVNULL,
        )


if __name__ == "__main__":
    main()
