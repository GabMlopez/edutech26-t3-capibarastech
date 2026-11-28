"""Regression tests for the local stack's Ollama dependency."""

import json
import subprocess

import pytest

from scripts import run_pladin_local as launcher


def test_existing_stopped_ollama_starts_before_model_check(monkeypatch):
    calls = []

    def fake_run(args, **kwargs):
        calls.append(args)
        if args[1:3] == ["inspect", "--format"]:
            return subprocess.CompletedProcess(args, 0, stdout="false\n")
        return subprocess.CompletedProcess(args, 0, stdout="")

    class Response:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return json.dumps({"models": [{"name": "qwen2.5:3b"}]}).encode()

    monkeypatch.setattr(launcher.sp, "run", fake_run)
    monkeypatch.setattr(launcher, "urlopen", lambda *_args, **_kwargs: Response())
    launcher.ensure_ollama()
    assert [launcher.DOCKER, "start", "pladin-ollama"] in calls
    assert not any(args[1] in {"run", "rm"} for args in calls)


def test_missing_model_fails_with_actionable_error(monkeypatch):
    def fake_run(args, **kwargs):
        if args[1:3] == ["inspect", "--format"]:
            return subprocess.CompletedProcess(args, 0, stdout="true\n")
        return subprocess.CompletedProcess(args, 0, stdout="")

    class Response:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return b'{"models": []}'

    monkeypatch.setattr(launcher.sp, "run", fake_run)
    monkeypatch.setattr(launcher, "urlopen", lambda *_args, **_kwargs: Response())
    with pytest.raises(RuntimeError, match="qwen2.5:3b"):
        launcher.ensure_ollama()


def test_optional_seed_confirms_import(monkeypatch):
    from datetime import date, timedelta

    today = date.today()
    writes = []

    def fake_request(url, key=None, payload=None):
        if url.endswith("/parciales") and payload is None:
            return []
        if url.endswith("/parciales"):
            return {"id": 1}
        if url.endswith("/semanas"):
            return [{"id": 2, "fecha_inicio": (today - timedelta(days=10)).isoformat(),
                     "fecha_fin": (today + timedelta(days=30)).isoformat()}]
        if url.endswith("/actividades/importar"):
            assert payload is not None
            writes.append(payload)
            return {"creadas": len(payload["actividades"])}
        raise AssertionError(url)

    monkeypatch.setattr(launcher, "request", fake_request)
    launcher.seed("http://127.0.0.1:8000", "fixture-key")
    assert len(writes) == 1
    assert writes[0]["confirmar"] is True
    assert len(writes[0]["actividades"]) == 4


def test_local_flows_include_weekly_generation():
    flows = launcher.local_flow_ids()
    assert "generar-semana" in flows
    assert (launcher.ROOT / "n8n/generar-semana.json").exists()
    assert all(name.startswith("pladinLocal") for name in flows.values())


def test_local_webhook_for_weekly_generation():
    hooks = launcher.local_webhooks("http://127.0.0.1:5678")
    assert hooks["generar-semana"] == "http://127.0.0.1:5678/webhook/pladin-generar-semana"
