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


def test_frontend_gateway_calls_n8n(tmp_path, monkeypatch):
    import json
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread

    seen = []

    class Hook(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            seen.append((self.path, self.headers["X-Pladin-Webhook-Key"], body))
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"propuestas":[],"aplicado":false}')

    with ThreadingHTTPServer(("127.0.0.1", 0), Hook) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            url = "/api/v1/automatizacion/replanificar/propuesta"
            data = {"parcial_id": 1, "fecha_no_laborable": "2026-03-05"}
            with TestClient(
                create_app(db_path=tmp_path / "gateway.db", api_key="fixture")
            ) as c:
                assert c.post(url, json=data).status_code == 401
                c.headers["X-API-Key"] = "fixture"
                monkeypatch.delenv("PLADIN_N8N_REPLAN_URL", raising=False)
                assert c.post(url, json=data).status_code == 503
                monkeypatch.setenv(
                    "PLADIN_N8N_REPLAN_URL",
                    f"http://127.0.0.1:{server.server_port}/webhook/pladin-replanificar",
                )
                monkeypatch.setenv("PLADIN_N8N_REPLAN_KEY", "fixture-webhook-key")
                r = c.post(url, json=data)
                assert r.status_code == 200 and r.json()["aplicado"] is False
                assert seen == [
                    (
                        "/webhook/pladin-replanificar",
                        "fixture-webhook-key",
                        {**data, "feriados": []},
                    )
                ]
        finally:
            server.shutdown()
            worker.join()


def test_whatsapp_reservation_needs_consent_and_is_unique(tmp_path, monkeypatch):
    import json

    from backend.automation import today

    monkeypatch.setenv(
        "PLADIN_WHATSAPP_CONTACTS",
        json.dumps(
            [
                {
                    "parcial_id": 1,
                    "rol": "docente",
                    "telefono": "+12025550101",
                    "consentimiento": True,
                },
                {
                    "parcial_id": 1,
                    "rol": "supervisor",
                    "telefono": "+12025550102",
                    "consentimiento": False,
                },
            ]
        ),
    )
    monkeypatch.setenv("PLADIN_WHATSAPP_ENABLED", "false")
    with TestClient(
        create_app(db_path=tmp_path / "whatsapp.db", api_key="fixture")
    ) as c:
        url = "/api/v1/automatizacion/whatsapp"
        assert c.get(url + "/contexto").status_code == 401
        c.headers["X-API-Key"] = "fixture"
        assert len(c.get(url + "/contexto").json()["contactos"]) == 1
        data = {"fecha": today().isoformat(), "telefono": "+12025550101"}
        assert c.post(url + "/reservar", json=data).json() == {"reservado": False}
        monkeypatch.setenv("PLADIN_WHATSAPP_ENABLED", "true")
        assert c.post(
            url + "/reservar", json={**data, "telefono": "+12025550102"}
        ).json() == {"reservado": False}
        assert c.post(url + "/reservar", json=data).json() == {"reservado": True}
        assert c.post(url + "/reservar", json=data).json() == {"reservado": False}


def test_apply_replan_persists_and_rejects_stale(tmp_path):
    with TestClient(create_app(db_path=tmp_path / "apply.db", api_key="fixture")) as c:
        c.headers["X-API-Key"] = "fixture"
        base = "/api/v1"
        part = c.post(
            base + "/parciales",
            json={
                "nombre": "P",
                "fecha_inicio": "2026-03-02",
                "fecha_fin": "2026-03-15",
            },
        ).json()
        weeks = c.get(base + f"/parciales/{part['id']}/semanas").json()
        act = c.post(
            base + "/actividades",
            json={
                "semana_id": weeks[0]["id"],
                "titulo": "Caso",
                "tipo": "clase",
                "fecha": "2026-03-05",
            },
        ).json()
        change = {
            "actividad_id": act["id"],
            "semana_id": weeks[0]["id"],
            "fecha": "2026-03-06",
        }
        body = {
            "parcial_id": part["id"],
            "fecha_no_laborable": "2026-03-05",
            "cambios": [change],
        }
        url = base + "/automatizacion/replanificar/aplicar"
        assert c.post(url, json=body).status_code == 422
        assert c.get(base + f"/actividades/{act['id']}").json()["fecha"] == "2026-03-05"
        assert (
            c.post(
                url,
                json={
                    **body,
                    "confirmar": True,
                    "justificacion": "Suspensión imprevista",
                },
            ).status_code
            == 200
        )
        saved = c.get(base + f"/actividades/{act['id']}").json()
        assert saved["fecha"] == "2026-03-06" and saved["estado"] == "reprogramada"
        assert (
            c.post(
                url,
                json={
                    **body,
                    "confirmar": True,
                    "justificacion": "Suspensión imprevista",
                },
            ).status_code
            == 409
        )
