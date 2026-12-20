import subprocess
from unittest.mock import MagicMock

import pytest

from app import experiment_execution as runner
from app.run_schemas import CreateSavedRun


@pytest.fixture
def request_data():
    return CreateSavedRun(
        experiment_id="scores-to-probabilities",
        schema_version="1.0.0",
        parameters={"scores": [2, 1, 0]},
    )


def test_real_runner(request_data):
    output = runner.execute_experiment(request_data)

    assert output["execution_type"] == "server"
    assert output["evidence_type"] == "illustrative"
    assert abs(sum(output["result"]["probabilities"]) - 1) < 1e-12


def test_missing_node(monkeypatch, request_data):
    monkeypatch.setattr(runner.shutil, "which", lambda *a: None)

    with pytest.raises(runner.ExperimentUnavailable):
        runner.execute_experiment(request_data)


def test_timeout(monkeypatch, request_data):
    def fail(*args, **kwargs):
        raise subprocess.TimeoutExpired("node", 10)

    monkeypatch.setattr(runner.subprocess, "run", fail)

    with pytest.raises(runner.ExperimentUnavailable):
        runner.execute_experiment(request_data)


@pytest.mark.parametrize("output", [
    b"invalid-json",
    b"[]",
    b"{}",
    b"x" * 16385,
])
def test_invalid_output(monkeypatch, request_data, output):
    monkeypatch.setattr(
        runner.subprocess,
        "run",
        lambda *a, **kw: subprocess.CompletedProcess(
            args=[], returncode=0, stdout=output, stderr=b""
        ),
    )

    with pytest.raises(runner.ExperimentUnavailable):
        runner.execute_experiment(request_data)


def test_runner_failure(monkeypatch, request_data):
    monkeypatch.setattr(
        runner.subprocess,
        "run",
        lambda *a, **kw: subprocess.CompletedProcess(
            args=[], returncode=1, stdout=b"",
            stderr=b"sensitive internal information"
        ),
    )

    with pytest.raises(runner.ExperimentUnavailable) as error:
        runner.execute_experiment(request_data)

    assert "sensitive internal information" not in str(error.value)


def test_concurrency_limit(monkeypatch, request_data):
    slots = MagicMock()
    slots.acquire.return_value = False

    monkeypatch.setattr(runner, "RUNNER_SLOTS", slots)

    execute = MagicMock()
    monkeypatch.setattr(runner.subprocess, "run", execute)

    with pytest.raises(runner.ExperimentUnavailable):
        runner.execute_experiment(request_data)

    execute.assert_not_called()
    slots.release.assert_not_called()


def test_credentials_not_passed(monkeypatch, request_data):
    monkeypatch.setenv("STUDIO_DATABASE_URL", "secret-database-url")
    monkeypatch.setenv("API_KEY", "secret-api-key")

    def inspect(*args, **kwargs):
        assert kwargs["shell"] is False
        assert "STUDIO_DATABASE_URL" not in kwargs["env"]
        assert "API_KEY" not in kwargs["env"]
        assert kwargs["timeout"] == 10

        return subprocess.CompletedProcess(
            args=[], returncode=1, stdout=b"", stderr=b""
        )

    monkeypatch.setattr(runner.subprocess, "run", inspect)

    with pytest.raises(runner.ExperimentUnavailable):
        runner.execute_experiment(request_data)
