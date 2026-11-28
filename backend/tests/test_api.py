from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook

from backend.main import create_app


@pytest.fixture
def client(tmp_path):
    with TestClient(
        create_app(db_path=tmp_path / "test.db", api_key="test-service-key")
    ) as c:
        yield c


def test_health_and_protected_routes(client):
    assert client.get("/health").json() == {"status": "ok"}
    for route in ("/api/v1/parciales", "/api/v1/actividades"):
        assert client.get(route).status_code == 401
        assert client.get(route, headers={"X-API-Key": "incorrecta"}).status_code == 401
        assert (
            client.get(route, headers={"X-API-Key": "test-service-key"}).status_code
            == 200
        )


def test_preview_and_explicit_commit(client):
    workbook = Workbook()
    workbook.active.append(
        ["titulo", "descripcion", "tipo", "fecha", "hora_inicio", "hora_fin", "aula"]
    )
    workbook.active.append(
        ["Fracciones", "", "clase", "2026-03-03", "09:00", "10:00", "A1"]
    )
    content = BytesIO()
    workbook.save(content)
    file = {"file": ("plan.xlsx", content.getvalue())}
    preview = "/api/v1/documentos/vista-previa"
    assert client.post(preview, files=file).status_code == 401
    headers = {"X-API-Key": "test-service-key"}
    parcial = client.post(
        "/api/v1/parciales",
        headers=headers,
        json={
            "nombre": "Parcial de prueba",
            "fecha_inicio": "2026-03-02",
            "fecha_fin": "2026-03-06",
        },
    ).json()
    semanas = client.get(
        f"/api/v1/parciales/{parcial['id']}/semanas", headers=headers
    ).json()
    result = client.post(preview, headers=headers, files=file)
    assert result.status_code == 200, result.text
    payload = result.json()
    assert payload["format"] == "xlsx" and payload["errors"] == []
    assert client.get("/api/v1/actividades", headers=headers).json()["items"] == []
    activities = [
        {**row, "semana_id": semanas[0]["id"]} for row in payload["activities"]
    ]
    assert client.post(
        "/api/v1/actividades/importar",
        headers=headers,
        json={"actividades": activities},
    ).status_code == 422
    commit = client.post(
        "/api/v1/actividades/importar",
        headers=headers,
        json={"actividades": activities, "confirmar": True},
    )
    assert commit.status_code == 201, commit.text
    assert (
        client.get("/api/v1/actividades", headers=headers).json()["items"][0]["titulo"]
        == "Fracciones"
    )


def test_upload_limits_and_supported_format(client):
    header = {"X-API-Key": "test-service-key"}
    path = "/api/v1/documentos/vista-previa"
    assert (
        client.post(
            path, headers=header, files={"file": ("plan.csv", b"x")}
        ).status_code
        == 415
    )
    assert (
        client.post(
            path, headers=header, files={"file": ("plan.xlsx", b"not zip")}
        ).status_code
        == 422
    )
    assert (
        client.post(
            path,
            headers=header,
            files={"file": ("plan.xlsx", b"x" * (5 * 1024**2 + 1))},
        ).status_code
        == 413
    )
    assert (
        client.post(
            path, headers=header, files={"file": ("plan.xlsx", b"x" * (6 * 1024**2))}
        ).status_code
        == 413
    )
