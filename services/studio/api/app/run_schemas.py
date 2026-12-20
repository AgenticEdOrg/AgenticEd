from datetime import datetime
from math import exp, isclose
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


Score = Annotated[float, Field(ge=-20, le=20)]
Probability = Annotated[float, Field(ge=0, le=1)]

SUM_TOLERANCE = 1e-12


class SoftmaxParameters(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        allow_inf_nan=False,
    )

    scores: list[Score] = Field(
        min_length=3,
        max_length=3,
    )


class SoftmaxResult(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        allow_inf_nan=False,
    )

    maximum: Score

    shifted: list[float] = Field(
        min_length=3,
        max_length=3,
    )

    exponentials: list[float] = Field(
        min_length=3,
        max_length=3,
    )

    denominator: float = Field(ge=1, le=3)

    probabilities: list[Probability] = Field(
        min_length=3,
        max_length=3,
    )

    sum: float

    @model_validator(mode="after")
    def validate_normalization(self):
        if abs(self.sum - 1) >= SUM_TOLERANCE:
            raise ValueError(
                "Probabilities must sum to one."
            )

        if abs(sum(self.probabilities) - self.sum) >= SUM_TOLERANCE:
            raise ValueError(
                "Probability entries must agree with their total."
            )

        return self


def validate_softmax_consistency(
    parameters: SoftmaxParameters,
    result: SoftmaxResult,
) -> None:
    scores = parameters.scores

    maximum = max(scores)
    shifted = [score - maximum for score in scores]
    exponentials = [exp(value) for value in shifted]
    denominator = sum(exponentials)
    probabilities = [
        value / denominator for value in exponentials
    ]

    def matches(actual: float, expected: float) -> bool:
        return isclose(
            actual,
            expected,
            rel_tol=1e-12,
            abs_tol=0.0,
        )

    if not matches(result.maximum, maximum):
        raise ValueError("Incorrect softmax maximum.")

    if not all(
        matches(actual, expected)
        for actual, expected in zip(result.shifted, shifted)
    ):
        raise ValueError("Incorrect shifted scores.")

    if not all(
        matches(actual, expected)
        for actual, expected in zip(
            result.exponentials, exponentials
        )
    ):
        raise ValueError("Incorrect exponential values.")

    if not matches(result.denominator, denominator):
        raise ValueError("Incorrect denominator.")

    if not all(
        matches(actual, expected)
        for actual, expected in zip(
            result.probabilities, probabilities
        )
    ):
        raise ValueError("Incorrect probabilities.")


class CreateSavedRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    experiment_id: Literal["scores-to-probabilities"]
    schema_version: Literal["1.0.0"]
    parameters: SoftmaxParameters


class SavedRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    workspace_id: UUID
    experiment_id: Literal["scores-to-probabilities"]
    schema_version: Literal["1.0.0"]
    parameters: SoftmaxParameters
    result: SoftmaxResult
    evidence_type: Literal["illustrative"]
    execution_type: Literal["server"]
    created_at: datetime

    @model_validator(mode="after")
    def validate_result(self):
        validate_softmax_consistency(
            self.parameters,
            self.result,
        )
        return self


class SavedRunList(BaseModel):
    items: list[SavedRun]
    limit: int
    offset: int
