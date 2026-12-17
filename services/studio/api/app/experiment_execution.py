import json
import os
import shutil
import subprocess
from pathlib import Path
from threading import BoundedSemaphore

from .run_schemas import (
    CreateSavedRun,
    SoftmaxResult,
    validate_softmax_consistency,
)


RUNNER_PATH = (
    Path(__file__).resolve().parent.parent
    / "experiment_runner.mjs"
)

MAX_PAYLOAD_BYTES = 16384
RUNNER_TIMEOUT_SECONDS = 10
RUNNER_SLOTS = BoundedSemaphore(2)


class ExperimentRejected(RuntimeError):
    pass


class ExperimentUnavailable(RuntimeError):
    pass


def execute_experiment(request: CreateSavedRun) -> dict:
    payload = request.model_dump_json().encode("utf-8")

    if len(payload) > MAX_PAYLOAD_BYTES:
        raise ExperimentRejected("Experiment input is too large.")

    if any(not -20 <= score <= 20
           for score in request.parameters.scores):
        raise ExperimentRejected("Scores must be between -20 and 20.")

    node = shutil.which("node")

    if not node or not RUNNER_PATH.is_file():
        raise ExperimentUnavailable("Experiment runner unavailable.")

    child_env = {
        key: os.environ[key]
        for key in ("SystemRoot", "WINDIR", "TEMP", "TMP")
        if key in os.environ
    }

    if not RUNNER_SLOTS.acquire(blocking=False):
        raise ExperimentUnavailable("Experiment runner is busy.")

    try:
        completed = subprocess.run(
            [node, str(RUNNER_PATH)],
            input=payload,
            capture_output=True,
            timeout=RUNNER_TIMEOUT_SECONDS,
            shell=False,
            cwd=str(RUNNER_PATH.parent),
            env=child_env,
        )
    except subprocess.TimeoutExpired:
        raise ExperimentUnavailable(
            "Experiment execution timed out."
        ) from None
    except OSError:
        raise ExperimentUnavailable(
            "Experiment runner unavailable."
        ) from None
    finally:
        RUNNER_SLOTS.release()

    if completed.returncode != 0:
        raise ExperimentUnavailable("Experiment execution failed.")

    if len(completed.stdout) > MAX_PAYLOAD_BYTES:
        raise ExperimentUnavailable("Invalid experiment output.")

    try:
        output = json.loads(completed.stdout)

        if not isinstance(output, dict):
            raise ValueError()

        if set(output) != {
            "experiment_id",
            "schema_version",
            "parameters",
            "result",
            "evidence_type",
            "execution_type",
        }:
            raise ValueError()

        if (
            output["experiment_id"] != request.experiment_id
            or output["schema_version"] != request.schema_version
            or output["parameters"] != request.parameters.model_dump()
            or output["evidence_type"] != "illustrative"
            or output["execution_type"] != "server"
            or not isinstance(output["result"], dict)
        ):
            raise ValueError()

        validated_result = SoftmaxResult.model_validate(
            output["result"]
        )

        validate_softmax_consistency(
            request.parameters,
            validated_result,
        )

        output["result"] = validated_result.model_dump()

    except (ValueError, TypeError, KeyError):
        raise ExperimentUnavailable(
            "Invalid experiment output."
        ) from None

    return output
