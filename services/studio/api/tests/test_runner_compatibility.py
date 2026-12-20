import pytest

from app.experiment_execution import execute_experiment
from app.run_schemas import CreateSavedRun, SoftmaxResult


@pytest.mark.parametrize("scores", [
    [2, 1, 0],
    [0, 0, 0],
    [-20, 0, 20],
    [20, 20, 20],
    [-20, -20, -20],
    [-1.5, 0.25, 3.75],
    [20, -20, -20],
    [-20, -20, 20],
    [0.000001, 0, -0.000001],
    [19.999999, 20, 19.999998],
    [0.1, 0.2, 0.3],
    [-0.1, -0.2, -0.3],
])
def test_real_runner_compatibility(scores):
    request = CreateSavedRun(
        experiment_id="scores-to-probabilities",
        schema_version="1.0.0",
        parameters={"scores": scores},
    )

    output = execute_experiment(request)

    assert output["experiment_id"] == request.experiment_id
    assert output["schema_version"] == request.schema_version
    assert output["parameters"]["scores"] == scores
    assert output["evidence_type"] == "illustrative"
    assert output["execution_type"] == "server"

    result = SoftmaxResult.model_validate(output["result"])

    assert abs(sum(result.probabilities) - 1) < 1e-12
    assert result.maximum == max(scores)
    assert len(result.probabilities) == 3
    assert all(0 <= p <= 1 for p in result.probabilities)
