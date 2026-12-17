import hashlib
import math
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from .provider_contracts import (
    Contract,
    Identifier,
    ProviderMode,
    ProviderUsage,
    ProviderRejected,
)


EMBEDDING_DIMENSIONS = 16
MAX_EMBEDDING_INPUTS = 32
MAX_EMBEDDING_CHARACTERS = 32000

BoundedText = Annotated[
    str,
    Field(min_length=1, max_length=8000),
]

VectorValue = Annotated[
    float,
    Field(ge=-1.0, le=1.0),
]

EmbeddingVector = Annotated[
    tuple[VectorValue, ...],
    Field(
        min_length=EMBEDDING_DIMENSIONS,
        max_length=EMBEDDING_DIMENSIONS,
    ),
]


class StructuredAnalysis(Contract):
    schema_version: Literal["1.0"]
    title: Annotated[str, Field(min_length=1, max_length=200)]
    summary: Annotated[str, Field(min_length=1, max_length=4000)]
    key_points: Annotated[
        tuple[BoundedText, ...],
        Field(min_length=1, max_length=10),
    ]
    limitations: Annotated[
        tuple[BoundedText, ...],
        Field(max_length=10),
    ]
    evidence_type: Literal["mock"]


class EmbeddingRequest(Contract):
    request_id: UUID
    provider_id: Identifier
    model_id: Identifier
    mode: ProviderMode

    inputs: Annotated[
        tuple[BoundedText, ...],
        Field(
            min_length=1,
            max_length=MAX_EMBEDDING_INPUTS,
        ),
    ]

    @model_validator(mode="after")
    def validate_inputs(self):
        if any(not value.strip() for value in self.inputs):
            raise ValueError("Blank embedding input.")

        if (
            sum(len(value) for value in self.inputs)
            > MAX_EMBEDDING_CHARACTERS
        ):
            raise ValueError("Embedding input limit exceeded.")

        return self


class EmbeddingResponse(Contract):
    request_id: UUID
    provider_id: Identifier
    model_id: Identifier
    mode: ProviderMode
    dimensions: Literal[16]

    vectors: Annotated[
        tuple[EmbeddingVector, ...],
        Field(
            min_length=1,
            max_length=MAX_EMBEDDING_INPUTS,
        ),
    ]

    usage: ProviderUsage
    evidence_type: Literal["mock"]

    @model_validator(mode="after")
    def validate_vectors(self):
        if self.usage.output_tokens != 0:
            raise ValueError("Unexpected embedding output usage.")

        if self.usage.source != "estimated":
            raise ValueError("Invalid mock usage source.")

        for vector in self.vectors:
            norm = math.sqrt(
                sum(value * value for value in vector)
            )

            if not math.isclose(
                norm,
                1.0,
                rel_tol=1e-9,
                abs_tol=1e-9,
            ):
                raise ValueError("Invalid vector normalization.")

        return self


def create_mock_structured_analysis() -> StructuredAnalysis:
    return StructuredAnalysis(
        schema_version="1.0",
        title="Mock research analysis",
        summary=(
            "Synthetic structured response for local testing."
        ),
        key_points=(
            "Structured output contract demonstration.",
            "No actual research conclusions generated.",
        ),
        limitations=(
            "Mock data only.",
            "Not grounded in research paper evidence.",
        ),
        evidence_type="mock",
    )


class MockEmbeddingProvider:
    """Deterministic offline test adapter, not semantic AI."""

    PROVIDER_ID = "mock"
    MODEL_ID = "mock-embedding-v1"

    @staticmethod
    def _vector(text: str) -> tuple[float, ...]:
        digest = hashlib.sha256(
            text.encode("utf-8")
        ).digest()

        values = [
            (value - 127.5) / 127.5
            for value in digest[:EMBEDDING_DIMENSIONS]
        ]

        norm = math.sqrt(
            sum(value * value for value in values)
        )

        return tuple(
            value / norm for value in values
        )

    async def embed(
        self,
        request: EmbeddingRequest,
    ) -> EmbeddingResponse:

        if (
            request.provider_id != self.PROVIDER_ID
            or request.model_id != self.MODEL_ID
        ):
            raise ProviderRejected(
                "Unsupported embedding model."
            )

        return EmbeddingResponse(
            request_id=request.request_id,
            provider_id=request.provider_id,
            model_id=request.model_id,
            mode=request.mode,
            dimensions=EMBEDDING_DIMENSIONS,
            vectors=tuple(
                self._vector(value)
                for value in request.inputs
            ),
            usage=ProviderUsage(
                input_tokens=sum(
                    len(value.split())
                    for value in request.inputs
                ),
                output_tokens=0,
                source="estimated",
            ),
            evidence_type="mock",
        )
