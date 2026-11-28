"""Run the local stack with real SQLite and a disposable n8n instance (Linux)."""

import argparse
import json
import os
import secrets
import signal
import subprocess as sp
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend/pladin_frontend"
IMAGE = "docker.n8n.io/n8nio/n8n:stable"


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


def wait(url, *, protected=False):
    for _ in range(75):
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
        except (TimeoutError, URLError):
            pass
        time.sleep(0.4)
    raise RuntimeError(f"Servicio no disponible: {url}")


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
    request(base + "/actividades/importar", key, {"actividades": batch})
    print(
        f"Parcial sintético guardado en SQLite: {partial['id']}; fecha para replanificar: {affected}",
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=ROOT / "data/pladin.sqlite3")
    parser.add_argument(
        "--seed", action="store_true", help="carga actividades sintéticas por la API"
    )
    args = parser.parse_args()
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(SystemExit(0)))
    db = args.db.expanduser().resolve()
    api, web, hook = (
        "http://127.0.0.1:8000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5678/webhook/pladin-replanificar",
    )
    import_hook = "http://127.0.0.1:5678/webhook/pladin-vista-previa"
    chat_hook = "http://127.0.0.1:5678/webhook/pladin-chatbot"
    report_hook = "http://127.0.0.1:5678/webhook/pladin-reporte"
    db.parent.mkdir(parents=True, exist_ok=True)
    key, hook_key = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    name = "pladin-local-" + secrets.token_hex(4)
    children = []
    docker = [
        "docker",
        "run",
        "--rm",
        "--network",
        "host",
        "-v",
        f"{name}:/home/node/.n8n",
        "-e",
        "N8N_DIAGNOSTICS_ENABLED=false",
        "-e",
        "N8N_VERSION_NOTIFICATIONS_ENABLED=false",
    ]
    try:
        with tempfile.TemporaryDirectory(prefix="pladin-n8n-") as path:
            temp = Path(path)
            # Only Docker's mapped directory can access these short-lived credentials.
            temp.chmod(0o755)
            flow_ids = {
                "replanificar": "pladinLocalReplan01",
                "chatbot": "pladinLocalChat01",
                "reporte": "pladinLocalReport01",
                "vista-previa-documentos": "pladinLocalImport01",
            }
            flows = [
                dict(json.loads((ROOT / f"n8n/{slug}.json").read_text()), id=flow_id)
                for slug, flow_id in flow_ids.items()
            ]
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
            (temp / "credentials.json").write_text(json.dumps(creds))
            (temp / "workflow.json").write_text(json.dumps(flows))
            for cmd in [
                ("import:credentials", "--input=/setup/credentials.json"),
                ("import:workflow", "--input=/setup/workflow.json"),
                *(
                    ("publish:workflow", f"--id={flow_id}")
                    for flow_id in flow_ids.values()
                ),
            ]:
                sp.run(
                    [*docker, "-v", f"{temp}:/setup:ro", IMAGE, *cmd],
                    check=True,
                    stdout=sp.DEVNULL,
                )
        sp.run(
            [
                *docker,
                "-d",
                "--name",
                name,
                "-e",
                "N8N_LISTEN_ADDRESS=127.0.0.1",
                IMAGE,
            ],
            check=True,
            stdout=sp.DEVNULL,
        )
        wait(hook, protected=True)
        wait(import_hook, protected=True)
        wait(chat_hook, protected=True)
        wait(report_hook, protected=True)
        env = {
            **os.environ,
            "PLADIN_API_KEY": key,
            "PLADIN_DB_PATH": str(db),
            "PLADIN_N8N_REPLAN_URL": hook,
            "PLADIN_N8N_REPLAN_KEY": hook_key,
            "PLADIN_WHATSAPP_ENABLED": "false",
        }
        children.append(
            sp.Popen(
                [
                    str(ROOT / ".venv/bin/uvicorn"),
                    "backend.main:app",
                    "--reload",
                    "--reload-dir",
                    str(ROOT / "backend"),
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8000",
                ],
                cwd=ROOT,
                env=env,
                start_new_session=True,
            )
        )
        wait(api + "/health")
        if args.seed:
            seed(api, key)
        children.append(
            sp.Popen(
                ["npm", "run", "dev", "--", "--port", "5173", "--strictPort"],
                cwd=FRONT,
                env={
                    **env,
                    "PLADIN_API_URL": api,
                    "PLADIN_N8N_IMPORT_URL": import_hook,
                    "PLADIN_N8N_IMPORT_KEY": hook_key,
                    "PLADIN_N8N_CHAT_URL": chat_hook,
                    "PLADIN_N8N_REPORT_URL": report_hook,
                    "PLADIN_N8N_WORKFLOW_KEY": hook_key,
                },
                start_new_session=True,
            )
        )
        wait(web + "/profesor/planificaciones")
        print(f"Pladin: {web}/profesor/planificaciones · SQLite: {db}", flush=True)
        while all(proc.poll() is None for proc in children):
            time.sleep(1)
    finally:
        for proc in children:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGTERM)
                proc.wait(timeout=10)
        sp.run(
            ["docker", "rm", "-f", name],
            check=False,
            stdout=sp.DEVNULL,
            stderr=sp.DEVNULL,
        )
        sp.run(
            ["docker", "volume", "rm", name],
            check=False,
            stdout=sp.DEVNULL,
            stderr=sp.DEVNULL,
        )


if __name__ == "__main__":
    main()
