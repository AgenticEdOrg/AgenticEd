from copy import deepcopy
from math import exp

import pytest
from pydantic import ValidationError

from app.run_schemas import (
    SoftmaxParameters,
    SoftmaxResult,
    validate_softmax_consistency,
)


def valid_result(scores):
    maximum = max(scores)
    shifted = [score - maximum for score in scores]
    exponentials = [exp(value) for value in shifted]
    denominator = sum(exponentials)
    probabilities = [
        value / denominator for value in exponentials
    ]

    return {
        "maximum": maximum,
        "shifted": shifted,
        "exponentials": exponentials,
        "denominator": denominator,
        "probabilities": probabilities,
        "sum": sum(probabilities),
    }


@pytest.mark.parametrize("scores", [
    [2.0, 1.0, 0.0],
    [0.0, 0.0, 0.0],
    [-20.0, 0.0, 20.0],
    [20.0, 20.0, 20.0],
    [-20.0, -20.0, -20.0],
    [-1.5, 0.25, 3.75],
])
def test_valid_results(scores):
    parameters = SoftmaxParameters(scores=scores)
    result = SoftmaxResult.model_validate(
        valid_result(scores)
    )
    validate_softmax_consistency(parameters, result)


@pytest.mark.parametrize("field", [
    "maximum",
    "shifted",
    "exponentials",
    "denominator",
    "probabilities",
    "sum",
])
def test_missing_fields(field):
    data = valid_result([2.0, 1.0, 0.0])
    del data[field]

    with pytest.raises(ValidationError):
        SoftmaxResult.model_validate(data)


@pytest.mark.parametrize("field,value", [
    ("maximum", 21.0),
    ("maximum", float("nan")),
    ("maximum", "2"),
    ("maximum", True),
    ("shifted", [0.0, -1.0]),
    ("shifted", [0.0, -1.0, float("inf")]),
    ("exponentials", [1.0, 0.5]),
    ("exponentials", [1.0, float("nan"), 0.1]),
    ("denominator", 0.0),
    ("denominator", 4.0),
    ("probabilities", [1.1, 0.0, 0.0]),
    ("probabilities", [-0.1, 0.5, 0.6]),
    ("probabilities", [0.5, 0.5]),
    ("probabilities", [0.2, 0.2, 0.2]),
    ("probabilities", ["0.5", 0.3, 0.2]),
    ("probabilities", [True, 0.0, 0.0]),
    ("sum", 0.9),
    ("sum", float("inf")),
    ("unexpected", "invalid"),
])
def test_invalid_result_structure(field, value):
    data = valid_result([2.0, 1.0, 0.0])
    data[field] = value

    with pytest.raises(ValidationError):
        SoftmaxResult.model_validate(data)


@pytest.mark.parametrize("field,value", [
    ("maximum", 3.0),
    ("shifted", [0.0, -2.0, -3.0]),
    ("exponentials", [1.0, 0.5, 0.2]),
    ("denominator", 2.0),
    ("probabilities", [0.5, 0.3, 0.2]),
])
def test_mathematically_incorrect_results(field, value):
    scores = [2.0, 1.0, 0.0]
    data = deepcopy(valid_result(scores))
    data[field] = value

    result = SoftmaxResult.model_validate(data)
    parameters = SoftmaxParameters(scores=scores)

    with pytest.raises(ValueError):
        validate_softmax_consistency(parameters, result)


@pytest.mark.parametrize("scores", [
    [21.0, 0.0, 0.0],
    [-21.0, 0.0, 0.0],
    [float("nan"), 0.0, 0.0],
    [float("inf"), 0.0, 0.0],
    [True, 0.0, 0.0],
    ["2", 1.0, 0.0],
])
def test_invalid_input_scores(scores):
    with pytest.raises(ValidationError):
        SoftmaxParameters(scores=scores)
