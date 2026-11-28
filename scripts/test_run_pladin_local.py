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
