import json
from copy import deepcopy
from subprocess import CompletedProcess

import pytest

from app import experiment_execution as execution
from app.run_schemas import CreateSavedRun


VALID_OUTPUT = {
    "experiment_id": "scores-to-probabilities",
    "schema_version": "1.0.0",
    "parameters": {"scores": [2, 1, 0]},
    "result": {
        "maximum": 2.0,
        "shifted": [0.0, -1.0, -2.0],
        "exponentials": [
            1.0,
            0.36787944117144233,
            0.1353352832366127,
        ],
        "denominator": 1.5032147244080551,
        "probabilities": [
            0.6652409557748218,
            0.24472847105479764,
            0.09003057317038046,
        ],
        "sum": 1.0,
    },
    "evidence_type": "illustrative",
    "execution_type": "server",
}


@pytest.fixture
def request_data():
    return CreateSavedRun(
        experiment_id="scores-to-probabilities",
        schema_version="1.0.0",
        parameters={"scores": [2, 1, 0]},
    )


def mock_runner(monkeypatch, output):
    monkeypatch.setattr(
        execution.shutil,
        "which",
        lambda _: "node",
    )

    monkeypatch.setattr(
        execution.subprocess,
        "run",
        lambda *args, **kwargs: CompletedProcess(
            args=["node"],
            returncode=0,
            stdout=json.dumps(output).encode("utf-8"),
            stderr=b"",
        ),
    )


def test_valid_runner_output(monkeypatch, request_data):
    mock_runner(monkeypatch, deepcopy(VALID_OUTPUT))

    output = execution.execute_experiment(request_data)

    assert output["result"] == VALID_OUTPUT["result"]


@pytest.mark.parametrize("field,value", [
    ("maximum", 3.0),
    ("shifted", [0.0, -2.0, -3.0]),
    ("exponentials", [1.0, 0.5, 0.2]),
    ("denominator", 2.0),
    ("probabilities", [0.5, 0.3, 0.2]),
    ("probabilities", [1.2, 0.0, 0.0]),
    ("probabilities", [0.2, 0.2, 0.2]),
    ("probabilities", [True, 0.0, 0.0]),
    ("probabilities", ["0.5", 0.3, 0.2]),
    ("maximum", float("nan")),
    ("denominator", float("inf")),
    ("sum", 0.8),
    ("unexpected", "private-test-marker"),
])
def test_invalid_runner_result(
    monkeypatch, request_data, field, value
):
    output = deepcopy(VALID_OUTPUT)
    output["result"][field] = value

    mock_runner(monkeypatch, output)

    with pytest.raises(
        execution.ExperimentUnavailable
    ) as error:
        execution.execute_experiment(request_data)

    assert str(error.value) == "Invalid experiment output."
    assert "private-test-marker" not in str(error.value)


@pytest.mark.parametrize("field", [
    "maximum",
    "shifted",
    "exponentials",
    "denominator",
    "probabilities",
    "sum",
])
def test_missing_runner_result_field(
    monkeypatch, request_data, field
):
    output = deepcopy(VALID_OUTPUT)
    del output["result"][field]

    mock_runner(monkeypatch, output)

    with pytest.raises(
        execution.ExperimentUnavailable,
        match="Invalid experiment output",
    ):
        execution.execute_experiment(request_data)
