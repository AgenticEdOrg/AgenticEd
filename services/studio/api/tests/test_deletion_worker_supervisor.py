import subprocess
import sys
from unittest.mock import MagicMock

import pytest

from app import deletion_worker_supervisor as supervisor


@pytest.fixture
def environment(monkeypatch):
    validate = MagicMock()
    runner = MagicMock()

    runner.return_value.returncode = 0

    monkeypatch.setattr(
        supervisor,
        "validate_worker_environment",
        validate,
    )

    monkeypatch.setattr(
        supervisor.subprocess,
        "run",
        runner,
    )

    return validate, runner


def test_supervisor_configuration():
    assert supervisor.HARD_WORKER_TIMEOUT_SECONDS == 150.0
    assert supervisor.WORKER_TIMEOUT_EXIT_CODE == 124


def test_successful_worker(environment):
    validate, runner = environment

    assert supervisor.run_supervised() == 0

    validate.assert_called_once_with()

    runner.assert_called_once_with(
        [
            sys.executable,
            "-m",
            "app.deletion_worker_runtime",
        ],
        stdin=subprocess.DEVNULL,
        timeout=150.0,
        check=False,
    )


@pytest.mark.parametrize(
    "returncode", [1, 2, 42, -9]
)
def test_worker_failure_propagated(
    environment, returncode
):
    _, runner = environment
    runner.return_value.returncode = returncode

    assert supervisor.run_supervised() == returncode

    runner.assert_called_once()


def test_worker_timeout(environment, capsys):
    _, runner = environment

    runner.side_effect = subprocess.TimeoutExpired(
        cmd="synthetic-worker",
        timeout=150.0,
    )

    assert supervisor.run_supervised() == 124

    output = capsys.readouterr()

    assert (
        "Deletion worker exceeded process timeout."
        in output.err
    )

    runner.assert_called_once()


def test_unsafe_environment_rejected(environment):
    validate, runner = environment

    validate.side_effect = RuntimeError(
        "Unsafe deletion worker configuration."
    )

    with pytest.raises(
        RuntimeError,
        match="Unsafe deletion worker configuration",
    ):
        supervisor.run_supervised()

    runner.assert_not_called()


def test_validation_before_process_start(environment):
    validate, runner = environment
    events = []

    validate.side_effect = lambda: events.append(
        "validated"
    )

    def run_worker(*args, **kwargs):
        events.append("started")
        return subprocess.CompletedProcess(
            args=args[0],
            returncode=0,
        )

    runner.side_effect = run_worker

    assert supervisor.run_supervised() == 0

    assert events == ["validated", "started"]


def test_process_launch_failure(environment):
    _, runner = environment

    runner.side_effect = OSError(
        "Process unavailable"
    )

    with pytest.raises(OSError):
        supervisor.run_supervised()

    runner.assert_called_once()


def test_timeout_does_not_restart_worker(environment):
    _, runner = environment

    runner.side_effect = subprocess.TimeoutExpired(
        cmd="synthetic-worker",
        timeout=150.0,
    )

    assert supervisor.run_supervised() == 124

    assert runner.call_count == 1


def test_timeout_does_not_disclose_command(
    environment, capsys
):
    _, runner = environment

    runner.side_effect = subprocess.TimeoutExpired(
        cmd="SYNTHETIC_PRIVATE_VALUE",
        timeout=150.0,
    )

    assert supervisor.run_supervised() == 124

    output = capsys.readouterr()

    assert "SYNTHETIC_PRIVATE_VALUE" not in output.err
    assert "SYNTHETIC_PRIVATE_VALUE" not in output.out
