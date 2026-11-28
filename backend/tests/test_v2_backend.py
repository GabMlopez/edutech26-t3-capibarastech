"""TDD tests for Pladin v2 backend additions."""

from datetime import timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.planning import init_db, router

SEMANA_OK = {
    "nombre": "Parcial 1",
    "fecha_inicio": "2026-03-02",
    "fecha_fin": "2026-03-20",
}


@pytest.fixture()
def client(tmp_path):
    db_path = str(tmp_path / "pladin.db")
    app = FastAPI()
    app.state.db_path = db_path
    init_db(db_path)
    from backend.automation import init_automation

    init_automation(db_path)
    app.include_router(router)
    from backend.automation import router as auto_router

    app.include_router(auto_router)
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def api_client(tmp_path):
    with TestClient(
        create_app(db_path=tmp_path / "api.db", api_key="test-service-key")
    ) as c:
        c.headers["X-API-Key"] = "test-service-key"
        yield c


@pytest.fixture()
def parcial(client):
    r = client.post("/api/v1/parciales", json=SEMANA_OK)
    assert r.status_code == 201
    return r.json()


@pytest.fixture()
def semana(parcial, client):
    return client.get(f"/api/v1/parciales/{parcial['id']}/semanas").json()[0]


def actividad(semana_id, /, **campos):
    base = {
        "semana_id": semana_id,
        "titulo": "Clase de fracciones",
        "descripcion": "Suma de fracciones",
        "tipo": "leccion",
        "fecha": "2026-03-03",
        "hora_inicio": "08:00:00",
        "hora_fin": "09:00:00",
        "aula": "101",
        "estado": "planificada",
    }
    base.update(campos)
    return base


def test_actividad_campos_nuevos(client, semana):
    client.post(
        f"/api/v1/parciales/{semana['parcial_id']}/temas", json={"nombre": "Fracciones"}
    )
    payload = actividad(
        semana["id"],
        tema="Fracciones",
        ajuste_inclusion=True,
        detalle_inclusion="Adaptación visual",
        justificacion_atraso="Feriado",
        fecha_original="2026-03-03",
    )
    r = client.post("/api/v1/actividades", json=payload)
    assert r.status_code == 201
    nueva = r.json()
    assert nueva["tema"] == "Fracciones"
    assert nueva["ajuste_inclusion"] is True
    assert nueva["detalle_inclusion"] == "Adaptación visual"
    assert nueva["justificacion_atraso"] == "Feriado"
    assert nueva["fecha_original"] == "2026-03-03"
    got = client.get(f"/api/v1/actividades/{nueva['id']}").json()
    assert got["tema"] == "Fracciones"
    assert got["tiene_evidencia"] is False


def test_actividad_campos_default_y_update(client, semana):
    sid = semana["id"]
    client.post(
        f"/api/v1/parciales/{semana['parcial_id']}/temas", json={"nombre": "Ecuaciones"}
    )
    nueva = client.post("/api/v1/actividades", json=actividad(sid)).json()
    assert nueva["tema"] == ""
    assert nueva["ajuste_inclusion"] is False
    assert nueva["fecha_original"] is None
    r = client.put(
        f"/api/v1/actividades/{nueva['id']}",
        json={"tema": "Ecuaciones", "ajuste_inclusion": False, "fecha_original": None},
    )
    assert r.status_code == 200
    assert r.json()["tema"] == "Ecuaciones"


def test_importar_campos_nuevos(client, semana):
    sid = semana["id"]
    client.post(
        f"/api/v1/parciales/{semana['parcial_id']}/temas", json={"nombre": "Importado"}
    )
    payload = {"actividades": [actividad(sid, tema="Importado", ajuste_inclusion=True)]}
    assert client.post("/api/v1/actividades/importar", json=payload).status_code == 422
    assert client.get("/api/v1/actividades").json()["total"] == 0
    r = client.post("/api/v1/actividades/importar", json={**payload, "confirmar": True})
    assert r.status_code == 201
    got = client.get("/api/v1/actividades").json()["items"][0]
    assert got["tema"] == "Importado"
    assert got["ajuste_inclusion"] is True


def test_evidencia_upload_list_download(api_client):
    p = api_client.post(
        "/api/v1/parciales",
        json={"nombre": "P", "fecha_inicio": "2026-03-02", "fecha_fin": "2026-03-06"},
    ).json()
    w = api_client.get(f"/api/v1/parciales/{p['id']}/semanas").json()[0]
    a = api_client.post(
        "/api/v1/actividades",
        json={
            "semana_id": w["id"],
            "titulo": "A",
            "tipo": "clase",
            "fecha": "2026-03-03",
        },
    ).json()
    content = b"hello evidence"
    r = api_client.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("nota.txt", content, "text/plain")},
        data={"descripcion": "desc"},
    )
    assert r.status_code == 415

    r = api_client.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("nota.pdf", content, "application/pdf")},
        data={"descripcion": "desc"},
    )
    assert r.status_code == 201, r.text
    meta = r.json()
    assert set(meta.keys()) == {
        "id",
        "actividad_id",
        "descripcion",
        "nombre_archivo",
        "tipo_archivo",
        "tamano",
        "registrado_en",
    }
    assert meta["actividad_id"] == a["id"]
    assert meta["nombre_archivo"] == "nota.pdf"
    assert meta["tipo_archivo"] == "application/pdf"
    assert meta["tamano"] == len(content)
    assert meta["descripcion"] == "desc"

    listed = api_client.get("/api/v1/evidencias").json()
    assert isinstance(listed, list)
    assert listed[0]["id"] == meta["id"]

    downloaded = api_client.get(f"/api/v1/evidencias/{meta['id']}/archivo")
    assert downloaded.status_code == 200
    assert downloaded.content == content

    act = api_client.get(f"/api/v1/actividades/{a['id']}").json()
    assert act["tiene_evidencia"] is True

    big = b"x" * (5 * 1024 * 1024 + 1)
    r = api_client.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("big.pdf", big, "application/pdf")},
    )
    assert r.status_code == 413

    r = api_client.post(
        "/api/v1/actividades/999/evidencias",
        files={"archivo": ("x.pdf", content, "application/pdf")},
    )
    assert r.status_code == 404


def test_evidencia_descripcion_limit(api_client):
    p = api_client.post(
        "/api/v1/parciales",
        json={"nombre": "P", "fecha_inicio": "2026-03-02", "fecha_fin": "2026-03-06"},
    ).json()
    w = api_client.get(f"/api/v1/parciales/{p['id']}/semanas").json()[0]
    a = api_client.post(
        "/api/v1/actividades",
        json={
            "semana_id": w["id"],
            "titulo": "A",
            "tipo": "clase",
            "fecha": "2026-03-03",
        },
    ).json()
    r = api_client.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("x.pdf", b"y", "application/pdf")},
        data={"descripcion": "x" * 2001},
    )
    assert r.status_code == 422


def test_temas_create_list_resumen(client, parcial):
    pid = parcial["id"]
    r = client.post(f"/api/v1/parciales/{pid}/temas", json={"nombre": "Fracciones"})
    assert r.status_code in (200, 201)
    tema = r.json()
    assert "id" in tema
    assert tema["nombre"] == "Fracciones"
    listed = client.get(f"/api/v1/parciales/{pid}/temas").json()
    assert any(t["nombre"] == "Fracciones" for t in listed)

    semana = client.get(f"/api/v1/parciales/{pid}/semanas").json()[0]
    client.post(
        "/api/v1/actividades",
        json=actividad(semana["id"], tema="Fracciones", estado="dictada"),
    )
    resumen = client.get(f"/api/v1/parciales/{pid}/temas/resumen").json()
    assert resumen["total"] == 1
    assert resumen["completados"] == 1

    client.post(f"/api/v1/parciales/{pid}/temas", json={"nombre": "Ecuaciones"})
    client.post(
        "/api/v1/actividades",
        json=actividad(semana["id"], tema="Ecuaciones", titulo="Otra"),
    )
    resumen2 = client.get(f"/api/v1/parciales/{pid}/temas/resumen").json()
    assert resumen2["total"] == 2
    assert resumen2["completados"] == 1


def test_actividades_no_crean_temas(client, parcial):
    pid = parcial["id"]
    semana = client.get(f"/api/v1/parciales/{pid}/semanas").json()[0]
    assert (
        client.post(
            "/api/v1/actividades", json=actividad(semana["id"], tema="NuevoTema")
        ).status_code
        == 422
    )
    temas = client.get(f"/api/v1/parciales/{pid}/temas").json()
    assert not any(t["nombre"] == "NuevoTema" for t in temas)


def test_holiday_alerts_3_and_7(client):
    from backend.automation import today

    hoy = today()
    for delta in (3, 7):
        client.post(
            "/api/v1/automatizacion/feriados",
            json={
                "fecha": (hoy + timedelta(days=delta)).isoformat(),
                "nombre": f"F{delta}",
            },
        )
    alerts = client.get(
        "/api/v1/automatizacion/alertas", params={"fecha": hoy.isoformat()}
    ).json()["items"]
    feriados = [x for x in alerts if x["tipo"] == "feriado"]
    assert sorted(x["dias"] for x in feriados) == [3, 7]


def test_replan_apply_confirmation(client, parcial):
    pid = parcial["id"]
    semana = client.get(f"/api/v1/parciales/{pid}/semanas").json()[0]
    act = client.post(
        "/api/v1/actividades",
        json=actividad(semana["id"], fecha="2026-03-05", tipo="clase"),
    ).json()
    body = {
        "parcial_id": pid,
        "fecha_no_laborable": "2026-03-05",
        "cambios": [
            {
                "actividad_id": act["id"],
                "semana_id": semana["id"],
                "fecha": "2026-03-06",
            }
        ],
    }
    assert (
        client.post(
            "/api/v1/automatizacion/replanificar/aplicar", json=body
        ).status_code
        == 422
    )
    assert (
        client.get(f"/api/v1/actividades/{act['id']}").json()["fecha"] == "2026-03-05"
    )
    r = client.post(
        "/api/v1/automatizacion/replanificar/aplicar", json={**body, "confirmar": False}
    )
    assert r.status_code == 422
    assert (
        client.post(
            "/api/v1/automatizacion/replanificar/aplicar",
            json={**body, "confirmar": True},
        ).status_code
        == 422
    )
    assert (
        client.get(f"/api/v1/actividades/{act['id']}").json()["fecha"] == "2026-03-05"
    )
    r = client.post(
        "/api/v1/automatizacion/replanificar/aplicar",
        json={
            **body,
            "confirmar": True,
            "justificacion": "Se suspendió la clase por una emergencia",
        },
    )
    assert r.status_code == 200
    saved = client.get(f"/api/v1/actividades/{act['id']}").json()
    assert saved["fecha"] == "2026-03-06"
    assert saved["estado"] == "reprogramada"
    assert saved["fecha_original"] == "2026-03-05"


def test_official_ecuador_holidays_alert_and_manual_override(client):
    from backend.automation import init_automation

    endpoint = "/api/v1/automatizacion/alertas"
    feriados = client.get(
        "/api/v1/automatizacion/feriados",
        params={"desde": "2026-12-18", "hasta": "2027-01-02"},
    )
    assert feriados.status_code == 200
    assert any(item["fecha"] == "2026-12-25" for item in feriados.json()["items"])
    week = client.get(endpoint, params={"fecha": "2026-12-18"}).json()["items"]
    assert any(
        x["tipo"] == "feriado" and x["fecha"] == "2026-12-25" and x["dias"] == 7
        for x in week
    )
    three = client.get(endpoint, params={"fecha": "2026-12-22"}).json()["items"]
    assert any(
        x["tipo"] == "feriado" and x["fecha"] == "2026-12-25" and x["dias"] == 3
        for x in three
    )
    assert (
        client.post(
            "/api/v1/automatizacion/feriados",
            json={"fecha": "2026-12-25", "nombre": "Ajuste docente"},
        ).status_code
        == 201
    )
    init_automation(client.app.state.db_path)
    week = client.get(endpoint, params={"fecha": "2026-12-18"}).json()["items"]
    assert any(
        x["fecha"] == "2026-12-25" and x["nombre"] == "Ajuste docente" for x in week
    )


def test_migration_existing_db(tmp_path):
    import sqlite3

    db_path = str(tmp_path / "old.db")
    conn = sqlite3.connect(db_path)
    conn.executescript(
        """
        CREATE TABLE parciales (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, fecha_inicio TEXT NOT NULL, fecha_fin TEXT NOT NULL);
        CREATE TABLE semanas (id INTEGER PRIMARY KEY AUTOINCREMENT, parcial_id INTEGER NOT NULL, numero INTEGER NOT NULL, fecha_inicio TEXT NOT NULL, fecha_fin TEXT NOT NULL);
        CREATE TABLE actividades (id INTEGER PRIMARY KEY AUTOINCREMENT, semana_id INTEGER NOT NULL, titulo TEXT NOT NULL, descripcion TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL, fecha TEXT NOT NULL, hora_inicio TEXT, hora_fin TEXT, aula TEXT NOT NULL DEFAULT '', estado TEXT NOT NULL DEFAULT 'planificada');
        """
    )
    conn.execute(
        "INSERT INTO parciales (nombre,fecha_inicio,fecha_fin) VALUES (?,?,?)",
        ("P", "2026-03-02", "2026-03-06"),
    )
    pid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.execute(
        "INSERT INTO semanas (parcial_id,numero,fecha_inicio,fecha_fin) VALUES (?,?,?,?)",
        (pid, 1, "2026-03-02", "2026-03-06"),
    )
    sid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.execute(
        "INSERT INTO actividades (semana_id,titulo,tipo,fecha) VALUES (?,?,?,?)",
        (sid, "A", "clase", "2026-03-03"),
    )
    conn.commit()
    conn.close()

    init_db(db_path)
    from backend.automation import init_automation

    init_automation(db_path)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cols = {
        r["name"] for r in conn.execute("PRAGMA table_info(actividades)").fetchall()
    }
    assert {
        "tema",
        "ajuste_inclusion",
        "detalle_inclusion",
        "justificacion_atraso",
        "fecha_original",
    } <= cols
    row = conn.execute("SELECT * FROM actividades").fetchone()
    assert row["tema"] == ""
    assert row["ajuste_inclusion"] == 0
    assert row["fecha_original"] is None
    tables = {
        r[0]
        for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    }
    assert {"temas", "evidencias"} <= tables
    conn.close()


def test_reporte_parcial(client, parcial):
    pid = parcial["id"]
    semana = client.get(f"/api/v1/parciales/{pid}/semanas").json()[0]
    client.post(f"/api/v1/parciales/{pid}/temas", json={"nombre": "Fracciones"})
    a = client.post(
        "/api/v1/actividades",
        json=actividad(semana["id"], tema="Fracciones", titulo="Doc"),
    ).json()
    client.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("x.pdf", b"y", "application/pdf")},
    )
    client.post(
        "/api/v1/actividades",
        json=actividad(
            semana["id"],
            tema="Fracciones",
            titulo="NoDoc",
            ajuste_inclusion=True,
            detalle_inclusion="Lectura guiada",
        ),
    )
    r = client.get(f"/api/v1/parciales/{pid}/reporte")
    assert r.status_code == 200
    data = r.json()
    assert "temas" in data
    tema = next(
        t
        for t in data["temas"]
        if t.get("nombre") == "Fracciones" or t.get("tema") == "Fracciones"
    )
    assert tema["documentadas"] == 1
    assert tema["no_documentadas"] == 1
    assert data["total_ajustes_inclusion"] == 1
    assert tema["ajustes_inclusion"] == 1
    assert tema["actividades"][1]["ajuste_inclusion"] is True
    assert tema["actividades"][1]["detalle_inclusion"] == "Lectura guiada"
