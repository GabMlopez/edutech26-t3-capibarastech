"""Tests TDD de backend/planning.py con SQLite temporal y FastAPI propio."""

from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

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
    app.include_router(router)
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def parcial(client):
    r = client.post("/api/v1/parciales", json=SEMANA_OK)
    assert r.status_code == 201
    return r.json()


@pytest.fixture()
def semana(parcial, client):
    r = client.get(f"/api/v1/parciales/{parcial['id']}/semanas")
    assert r.status_code == 200
    return r.json()[0]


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


# ------------------------------------------------------------- parciales ----
def test_crear_parcial_genera_semanas_de_7_dias_recortadas(client, parcial):
    assert parcial["nombre"] == "Parcial 1"
    r = client.get(f"/api/v1/parciales/{parcial['id']}/semanas")
    semanas = r.json()
    assert [(s["fecha_inicio"], s["fecha_fin"]) for s in semanas] == [
        ("2026-03-02", "2026-03-08"),
        ("2026-03-09", "2026-03-15"),
        ("2026-03-16", "2026-03-20"),  # recortada al final del parcial
    ]
    assert [s["numero"] for s in semanas] == [1, 2, 3]
    assert all(s["parcial_id"] == parcial["id"] for s in semanas)


def test_listar_parciales_ordenado(client):
    for nombre, ini, fin in [
        ("B", "2026-04-01", "2026-04-10"),
        ("A", "2026-03-01", "2026-03-10"),
    ]:
        assert (
            client.post(
                "/api/v1/parciales",
                json={"nombre": nombre, "fecha_inicio": ini, "fecha_fin": fin},
            ).status_code
            == 201
        )
    nombres = [p["nombre"] for p in client.get("/api/v1/parciales").json()]
    assert nombres == ["A", "B"]


def test_parcial_validacion(client):
    r = client.post(
        "/api/v1/parciales",
        json={"nombre": "", "fecha_inicio": "2026-03-01", "fecha_fin": "2026-03-10"},
    )
    assert r.status_code == 422
    r = client.post(
        "/api/v1/parciales",
        json={"nombre": "X", "fecha_inicio": "2026-03-10", "fecha_fin": "2026-03-01"},
    )
    assert r.status_code == 422
    assert client.get("/api/v1/parciales/999/semanas").status_code == 404
    assert client.get("/api/v1/parciales/999").status_code == 404


# ------------------------------------------------------------ actividades ---
def test_crud_actividad(client, semana):
    sid = semana["id"]
    r = client.post("/api/v1/actividades", json=actividad(sid))
    assert r.status_code == 201
    nueva = r.json()
    assert nueva["estado"] == "planificada"
    assert nueva["hora_inicio"] == "08:00:00"

    got = client.get(f"/api/v1/actividades/{nueva['id']}")
    assert got.status_code == 200
    assert got.json()["titulo"] == "Clase de fracciones"

    r = client.put(
        f"/api/v1/actividades/{nueva['id']}",
        json={"titulo": "Repaso", "estado": "dictada"},
    )
    assert r.status_code == 200
    assert r.json()["titulo"] == "Repaso"
    assert r.json()["estado"] == "dictada"
    assert r.json()["tipo"] == "leccion"  # sin cambios

    assert client.delete(f"/api/v1/actividades/{nueva['id']}").status_code == 204
    assert client.get(f"/api/v1/actividades/{nueva['id']}").status_code == 404
    assert client.delete(f"/api/v1/actividades/{nueva['id']}").status_code == 404
    assert (
        client.put("/api/v1/actividades/999", json={"titulo": "x"}).status_code == 404
    )


def test_validacion_actividad(client, semana):
    sid = semana["id"]
    casos = [
        {"semana_id": 999},  # semana inexistente -> 404
        {"fecha": "2026-03-30"},  # fuera de la semana -> 422
        {"hora_inicio": "09:00:00", "hora_fin": "08:00:00"},  # orden -> 422
        {"hora_inicio": "09:00:00", "hora_fin": "09:00:00"},  # igual -> 422
        {"tipo": "karate"},  # enum -> 422
        {"estado": "perdida"},  # enum -> 422
        {"titulo": ""},  # tamaño -> 422
        {"titulo": "x" * 201},
        {"descripcion": "x" * 2001},
        {"aula": "x" * 101},
    ]
    for parche in casos:
        r = client.post("/api/v1/actividades", json=actividad(sid, **parche))
        assert r.status_code in (404, 422), (parche, r.status_code)
        assert r.status_code == (404 if "semana_id" in parche else 422)
    assert client.get("/api/v1/actividades/999").status_code == 404
    # ninguna quedó registrada
    assert client.get("/api/v1/actividades").json()["total"] == 0


def test_actualizar_con_semana_invalida(client, semana):
    nueva = client.post("/api/v1/actividades", json=actividad(semana["id"])).json()
    assert (
        client.put(
            f"/api/v1/actividades/{nueva['id']}", json={"semana_id": 999}
        ).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/v1/actividades/{nueva['id']}", json={"fecha": "2026-06-01"}
        ).status_code
        == 422
    )


# -------------------------------------------------------------- calendario --
def test_calendario_filtro_orden_y_paginacion(client, semana):
    sid = semana["id"]
    datos = [
        actividad(
            sid,
            titulo="C",
            fecha="2026-03-05",
            hora_inicio="10:00:00",
            hora_fin="11:00:00",
        ),
        actividad(
            sid,
            titulo="A",
            fecha="2026-03-03",
            hora_inicio="08:00:00",
            hora_fin="09:00:00",
        ),
        actividad(
            sid,
            titulo="B",
            fecha="2026-03-03",
            hora_inicio="09:00:00",
            hora_fin="10:00:00",
        ),
        actividad(
            client.get(f"/api/v1/parciales/{semana['parcial_id']}/semanas").json()[1][
                "id"
            ],
            titulo="D",
            fecha="2026-03-10",
            hora_inicio="08:00:00",
            hora_fin="09:00:00",
        ),
    ]
    for d in datos:
        assert client.post("/api/v1/actividades", json=d).status_code == 201

    todos = client.get("/api/v1/actividades").json()
    assert todos["total"] == 4
    assert [a["titulo"] for a in todos["items"]] == ["A", "B", "C", "D"]

    rango = client.get(
        "/api/v1/actividades", params={"desde": "2026-03-03", "hasta": "2026-03-05"}
    ).json()
    assert [a["titulo"] for a in rango["items"]] == ["A", "B", "C"]

    por_semana = client.get("/api/v1/actividades", params={"semana_id": sid}).json()
    assert por_semana["total"] == 3
    assert (
        client.get("/api/v1/actividades", params={"semana_id": 999}).status_code == 404
    )

    pagina = client.get("/api/v1/actividades", params={"limit": 2, "offset": 2}).json()
    assert [a["titulo"] for a in pagina["items"]] == ["C", "D"]
    assert pagina["total"] == 4

    assert (
        client.get(
            "/api/v1/actividades", params={"desde": "2026-03-10", "hasta": "2026-03-03"}
        ).status_code
        == 422
    )


# --------------------------------------------------------------- importar ---
def test_importar_todo_o_nada(client, semana):
    sid = semana["id"]
    r = client.post(
        "/api/v1/actividades/importar",
        json={
            "actividades": [actividad(sid, titulo="Uno"), actividad(sid, titulo="Dos")],
            "confirmar": True,
        },
    )
    assert r.status_code == 201
    assert r.json()["creadas"] == 2
    assert client.get("/api/v1/actividades").json()["total"] == 2

    # un elemento inválido revierte la importación completa
    r = client.post(
        "/api/v1/actividades/importar",
        json={
            "actividades": [
                actividad(sid, titulo="Tres"),
                actividad(
                    sid, titulo="Malo", hora_inicio="10:00:00", hora_fin="09:00:00"
                ),
            ],
            "confirmar": True,
        },
    )
    assert r.status_code == 422
    assert client.get("/api/v1/actividades").json()["total"] == 2

    # semana inexistente también revierte
    r = client.post(
        "/api/v1/actividades/importar", json={"actividades": [actividad(999)], "confirmar": True}
    )
    assert r.status_code == 404
    assert client.get("/api/v1/actividades").json()["total"] == 2

    # confirmación explícita rechazada
    r = client.post(
        "/api/v1/actividades/importar",
        json={"actividades": [actividad(sid)], "confirmar": False},
    )
    assert r.status_code == 422
    assert client.get("/api/v1/actividades").json()["total"] == 2


def test_importar_supera_maximo(client, semana):
    r = client.post(
        "/api/v1/actividades/importar",
        json={"actividades": [actividad(semana["id"])] * 501},
    )
    assert r.status_code == 422
    assert client.get("/api/v1/actividades").json()["total"] == 0


# ------------------------------------------------------------ persistencia ---
def test_persistencia_sqlite_entre_ciclos_de_app(tmp_path, client, parcial, semana):
    assert (
        client.post(
            "/api/v1/actividades",
            json=actividad(semana["id"], titulo="Persistida"),
        ).status_code
        == 201
    )
    db_path = client.app.state.db_path  # misma ruta, nueva app/cliente
    app2 = FastAPI()
    app2.state.db_path = db_path
    init_db(db_path)
    app2.include_router(router)
    with TestClient(app2) as c2:
        assert c2.get("/api/v1/parciales").json()[0]["nombre"] == "Parcial 1"
        items = c2.get("/api/v1/actividades").json()["items"]
        assert [a["titulo"] for a in items] == ["Persistida"]


def test_claves_foraneas_y_transaccion(client, parcial, semana):
    nueva = client.post("/api/v1/actividades", json=actividad(semana["id"])).json()
    # borrar el parcial elimina en cascada semanas y actividades
    import sqlite3

    conn = sqlite3.connect(client.app.state.db_path)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("DELETE FROM parciales WHERE id = ?", (parcial["id"],))
    conn.commit()
    assert conn.execute("SELECT COUNT(*) FROM actividades").fetchone()[0] == 0
    conn.close()
    assert client.get(f"/api/v1/actividades/{nueva['id']}").status_code == 404
    assert date.fromisoformat(semana["fecha_inicio"]) <= date.fromisoformat(
        semana["fecha_fin"]
    )


def test_tutoria_sin_hora_y_actualizacion_nula(client, semana):
    start = client.post(
        "/api/v1/actividades", json=actividad(semana["id"], tipo="tutoria")
    )
    assert start.status_code == 201, start.text
    url = f"/api/v1/actividades/{start.json()['id']}"
    assert client.put(url, json={"hora_inicio": None}).status_code == 422
    updated = client.put(url, json={"hora_inicio": None, "hora_fin": None})
    assert updated.status_code == 200, updated.text
    assert updated.json()["hora_inicio"] is None
    assert client.put(url, json={"hora_inicio": "09:00+01:00"}).status_code == 422


def test_parcial_extremo(client):
    body = {"nombre": "Fin", "fecha_inicio": "9999-12-31", "fecha_fin": "9999-12-31"}
    assert client.post("/api/v1/parciales", json=body).status_code == 201
    body["fecha_inicio"] = "2026-01-01"
    assert client.post("/api/v1/parciales", json=body).status_code == 422
