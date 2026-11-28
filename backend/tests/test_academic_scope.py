import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from backend.institution import password_hash
from backend.main import create_app


@pytest.fixture
def app_client(tmp_path):
    path = tmp_path / "academic.db"
    with TestClient(create_app(db_path=path, api_key="test")) as client:
        # Fictitious second professor with the same subject/course: ownership still isolates.
        with sqlite3.connect(path) as conn:
            data = json.loads(
                conn.execute("SELECT data FROM institution").fetchone()[0]
            )
            original = next(a for a in data["accounts"] if a["id"] == "profesor")
            data["accounts"].append(
                {
                    **original,
                    "id": "second",
                    "email": "second@test.edu",
                    "salt": "test",
                    "digest": password_hash("TestPassword123", "test"),
                }
            )
            data["assignments"].append(
                {
                    "id": "second",
                    "professorId": "second",
                    "subjectId": "fis",
                    "classId": "2a",
                }
            )
            conn.execute("UPDATE institution SET data=?", (json.dumps(data),))
        client.headers["X-API-Key"] = "test"
        yield client, path


def login(client, email="profesor@pladin.test", password="PladinDemo#2026"):
    client.headers.pop("Authorization", None)
    response = client.post(
        "/api/v1/institucion/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    client.headers["Authorization"] = "Bearer " + response.json()["token"]
    return response.json()


def setup_plan(client):
    login(client, "supervisor@pladin.test")
    proposal = {
        "asignatura": "Física",
        "nombre": "Prueba curricular",
        "fecha_inicio": "2026-03-02",
        "fecha_fin": "2026-03-20",
        "temas": ["Cinemática", "Dinámica"],
        "confirmar": True,
    }
    result = client.post("/api/v1/academico/silabo/confirmar", json=proposal)
    assert result.status_code == 201, result.text
    pid = result.json()["parcial_id"]
    sid = client.get(f"/api/v1/parciales/{pid}/semanas").json()[0]["id"]
    login(client)
    return pid, sid


def payload(sid, **updates):
    return dict(
        semana_id=sid,
        asignatura="Física",
        curso_id="2a",
        tema="Cinemática",
        titulo="Movimiento",
        tipo="clase",
        fecha="2026-03-03",
        **updates,
    )


def test_three_partials_persistent_login_and_role_permissions(app_client):
    c, path = app_client
    user = login(c)
    assert len(c.get("/api/v1/parciales").json()) == 3
    assert user["data"]["subjects"] == [{"id": "fis", "name": "Física"}]
    assert [x["id"] for x in user["data"]["classes"]] == ["2a"]
    assert (
        c.post(
            "/api/v1/parciales",
            json={
                "nombre": "No",
                "fecha_inicio": "2026-01-01",
                "fecha_fin": "2026-01-02",
            },
        ).status_code
        == 403
    )
    assert (
        c.post(
            "/api/v1/institucion",
            json={"action": "catalog", "payload": {"subjects": ["Otra"]}},
        ).status_code
        == 403
    )
    c.headers["Authorization"] = "Bearer forged"
    assert c.get("/api/v1/actividades").status_code == 401
    c.headers.pop("Authorization")
    c.headers["X-Pladin-Browser"] = "1"
    assert c.get("/api/v1/actividades").status_code == 401
    c.headers.pop("X-Pladin-Browser")
    with sqlite3.connect(path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] > 0


def test_catalog_schedule_ownership_and_evidence(app_client):
    c, _ = app_client
    pid, sid = setup_plan(c)
    body = payload(sid, estado="dictada", hora_inicio="10:00", hora_fin="11:00")
    response = c.post("/api/v1/actividades", json=body)
    assert response.status_code == 201, response.text
    a = response.json()
    assert a["estado"] == "planificada"
    assert (a["hora_inicio"], a["hora_fin"], a["aula"]) == (
        "07:00:00",
        "08:00:00",
        "Aula 14",
    )
    assert a["profesor_id"] == "profesor"
    for changes in (
        {"tema": "Inventado"},
        {"asignatura": "Matemáticas"},
        {"curso_id": "8a"},
        {"aula": "Aula ajena"},
    ):
        assert c.post("/api/v1/actividades", json={**body, **changes}).status_code in (
            403,
            422,
        )
    evidence = c.post(
        f"/api/v1/actividades/{a['id']}/evidencias",
        files={"archivo": ("e.png", b"png", "image/png")},
    )
    assert evidence.status_code == 201, evidence.text
    eid = evidence.json()["id"]
    login(c, "second@test.edu", "TestPassword123")
    assert c.get("/api/v1/actividades").json()["total"] == 0
    assert c.get(f"/api/v1/actividades/{a['id']}").status_code == 404
    assert (
        c.put(f"/api/v1/actividades/{a['id']}", json={"titulo": "No"}).status_code
        == 404
    )
    assert c.delete(f"/api/v1/actividades/{a['id']}").status_code == 404
    assert c.get("/api/v1/evidencias").json() == []
    assert c.get(f"/api/v1/evidencias/{eid}/archivo").status_code == 404
    assert c.get(f"/api/v1/parciales/{pid}/reporte").json()["total_actividades"] == 0
    assert (
        c.post(
            "/api/v1/automatizacion/chatbot",
            json={"mensaje": "agenda", "desde": "2026-03-01", "hasta": "2026-03-20"},
        ).json()["actividades"]
        == []
    )


def test_completion_counts_no_canceled_or_duplicate_topics(app_client):
    c, _ = app_client
    pid, sid = setup_plan(c)
    a = c.post("/api/v1/actividades", json=payload(sid)).json()
    assert (
        c.put(
            f"/api/v1/actividades/{a['id']}", json={"estado": "cancelada"}
        ).status_code
        == 200
    )
    assert c.get(f"/api/v1/parciales/{pid}/temas/resumen").json() == {
        "total": 2,
        "completados": 0,
    }
    c.put(f"/api/v1/actividades/{a['id']}", json={"estado": "dictada"})
    assert c.get(f"/api/v1/parciales/{pid}/temas/resumen").json() == {
        "total": 2,
        "completados": 1,
    }
    duplicate = c.post("/api/v1/actividades", json=payload(sid)).json()
    c.put(f"/api/v1/actividades/{duplicate['id']}", json={"estado": "dictada"})
    assert c.get(f"/api/v1/parciales/{pid}/temas/resumen").json()["completados"] == 1
    login(c, "supervisor@pladin.test")
    report = c.get(
        f"/api/v1/academico/reporte/{pid}?asignatura=Física&profesor_id=second"
    ).json()
    assert report["avance"] == {"total": 2, "completados": 0}
    assert report["detalle"]["total_actividades"] == 0
    assert (
        c.post(
            f"/api/v1/parciales/{pid}/temas",
            json={"nombre": "Otro", "asignatura": "Matemáticas"},
        ).status_code
        == 403
    )


def test_draft_and_weekly_dates_do_not_write(app_client):
    c, _ = app_client
    pid, _ = setup_plan(c)
    result = c.post(
        "/api/v1/academico/actividad/borrador",
        json={
            "parcial_id": pid,
            "prompt": "En Física una prueba de Cinemática. Título: Movimiento uniforme",
        },
    ).json()
    assert result["tipo"] == "Prueba"
    assert result["titulo"] == "Movimiento uniforme"
    assert result["tema"] == "Cinemática"
    body = {
        "parcial_id": pid,
        "asignatura": "Física",
        "curso_id": "2a",
        "tema": "Cinemática",
        "desde": "2026-03-02",
        "hasta": "2026-03-06",
    }
    response = c.post("/api/v1/academico/planificar", json=body)
    assert response.status_code == 200, response.text
    assert len(response.json()["actividades"]) == 5
    assert (
        c.post(
            "/api/v1/academico/planificar", json={**body, "hasta": "2026-04-01"}
        ).status_code
        == 422
    )
    assert c.get("/api/v1/actividades").json()["total"] == 0


def test_revoked_assignment_takes_effect_without_new_login(app_client):
    c, path = app_client
    _, sid = setup_plan(c)
    c.post("/api/v1/actividades", json=payload(sid))
    with sqlite3.connect(path) as conn:
        data = json.loads(conn.execute("SELECT data FROM institution").fetchone()[0])
        data["assignments"] = [
            a for a in data["assignments"] if a["professorId"] != "profesor"
        ]
        conn.execute("UPDATE institution SET data=?", (json.dumps(data),))
    assert c.get("/api/v1/actividades").json()["total"] == 0
    assert c.post("/api/v1/actividades", json=payload(sid)).status_code == 403
