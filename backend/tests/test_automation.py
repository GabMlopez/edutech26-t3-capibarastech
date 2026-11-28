from fastapi.testclient import TestClient

from backend.main import create_app


def test_automation_pipeline(tmp_path):
    with TestClient(create_app(db_path=tmp_path / "auto.db", api_key="fixture")) as c:
        root = "/api/v1"
        assert c.get(root + "/automatizacion/alertas").status_code == 401
        c.headers["X-API-Key"] = "fixture"
        p = c.post(
            root + "/parciales",
            json={
                "nombre": "P1",
                "fecha_inicio": "2026-03-02",
                "fecha_fin": "2026-03-15",
            },
        ).json()
        w = c.get(root + f"/parciales/{p['id']}/semanas").json()[0]
        a = c.post(
            root + "/actividades",
            json={
                "semana_id": w["id"],
                "titulo": "Fracciones",
                "tipo": "clase",
                "fecha": "2026-03-05",
            },
        ).json()
        assert (
            c.post(
                root + "/automatizacion/feriados",
                json={"fecha": "2026-03-05", "nombre": "Festivo"},
            ).status_code
            == 201
        )
        preview = c.post(
            root + "/automatizacion/replanificar",
            json={"parcial_id": p["id"], "fecha_no_laborable": "2026-03-05"},
        ).json()
        assert preview["propuestas"][0]["fecha_propuesta"] == "2026-03-06"
        assert c.get(root + f"/actividades/{a['id']}").json()["fecha"] == "2026-03-05"
        alerts = c.get(
            root + "/automatizacion/alertas", params={"fecha": "2026-03-02"}
        ).json()["items"]
        assert [(x["tipo"], x.get("dias")) for x in alerts] == [("feriado", 3)]
        assert (
            c.get(
                root + "/automatizacion/alertas", params={"fecha": "2026-03-06"}
            ).json()["items"][0]["tipo"]
            == "atraso"
        )
        report = c.post(
            root + "/automatizacion/reporte",
            json={"desde": "2026-03-02", "hasta": "2026-03-15"},
        ).json()
        assert report["total"] == 1 and report["por_estado"]["planificada"] == 1
        chat = c.post(
            root + "/automatizacion/chatbot",
            json={
                "mensaje": "Ver calendario",
                "desde": "2026-03-02",
                "hasta": "2026-03-15",
            },
        ).json()
        assert (
            chat["intencion"] == "calendario"
            and chat["actividades"][0]["titulo"] == "Fracciones"
        )
        plan = c.post(
            root + "/automatizacion/chatbot", json={"mensaje": "Plan: Fracciones"}
        ).json()
        assert plan["intencion"] == "plan" and len(plan["borrador"]) == 3


def test_replanning_context_is_read_only(tmp_path):
    with TestClient(
        create_app(db_path=tmp_path / "context.db", api_key="fixture")
    ) as c:
        c.headers["X-API-Key"] = "fixture"
        root = "/api/v1"
        p = c.post(
            root + "/parciales",
            json={
                "nombre": "P",
                "fecha_inicio": "2026-03-02",
                "fecha_fin": "2026-03-08",
            },
        ).json()
        w = c.get(root + f"/parciales/{p['id']}/semanas").json()[0]
        a = c.post(
            root + "/actividades",
            json={
                "semana_id": w["id"],
                "titulo": "A",
                "tipo": "clase",
                "fecha": "2026-03-05",
            },
        ).json()
        c.post(
            root + "/automatizacion/feriados",
            json={"fecha": "2026-03-06", "nombre": "Feriado"},
        )
        url = root + "/automatizacion/replanificar/contexto"
        body = {
            "parcial_id": p["id"],
            "fecha_no_laborable": "2026-03-05",
            "feriados": ["2026-03-07"],
        }
        r = c.post(url, json=body)
        assert r.status_code == 200, r.text
        assert r.json()["bloqueados"] == ["2026-03-06", "2026-03-07"]
        assert r.json()["candidatas"][0]["id"] == a["id"]
        assert r.json()["semanas"][0]["id"] == w["id"]
        assert c.get(root + f"/actividades/{a['id']}").json()["fecha"] == "2026-03-05"
        assert c.post(url, json={**body, "parcial_id": 999}).status_code == 404
