import asyncio
import math
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.provider_contracts import (
    ProviderMode,
    ProviderRejected,
)

from app.provider_extended import (
    EmbeddingRequest,
    EmbeddingResponse,
    StructuredAnalysis,
    MockEmbeddingProvider,
    create_mock_structured_analysis,
)


def make_request(**changes):
    values = {
        "request_id": uuid4(),
        "provider_id": "mock",
        "model_id": "mock-embedding-v1",
        "mode": ProviderMode.MANAGED,
        "inputs": (
            "Attention mechanisms",
            "Neural network architecture",
        ),
    }

    values.update(changes)
    return EmbeddingRequest(**values)


def execute(request):
    return asyncio.run(
        MockEmbeddingProvider().embed(request)
    )


def test_structured_output():
    result = create_mock_structured_analysis()

    assert result.schema_version == "1.0"
    assert result.evidence_type == "mock"
    assert len(result.key_points) == 2
    assert len(result.limitations) == 2


def test_structured_output_deterministic():
    assert (
        create_mock_structured_analysis()
        == create_mock_structured_analysis()
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"title": ""},
        {"summary": ""},
        {"key_points": ()},
        {"schema_version": "2.0"},
        {"evidence_type": "provider"},
        {"unexpected": "field"},
    ],
)
def test_invalid_structured_output(changes):
    values = (
        create_mock_structured_analysis().model_dump()
    )

    values.update(changes)

    with pytest.raises(ValidationError):
        StructuredAnalysis(**values)


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_embedding_modes(mode):
    request = make_request(mode=mode)
    response = execute(request)

    assert response.request_id == request.request_id
    assert response.mode == mode
    assert response.evidence_type == "mock"
    assert response.dimensions == 16
    assert len(response.vectors) == 2
    assert response.usage.input_tokens == 5
    assert response.usage.output_tokens == 0
    assert response.usage.source == "estimated"


def test_embedding_deterministic():
    request = make_request()

    assert execute(request) == execute(request)


def test_same_input_same_vector():
    response = execute(
        make_request(inputs=("same text", "same text"))
    )

    assert response.vectors[0] == response.vectors[1]


def test_different_input_different_vector():
    response = execute(
        make_request(inputs=("first", "second"))
    )

    assert response.vectors[0] != response.vectors[1]


def test_vector_normalization():
    response = execute(make_request())

    for vector in response.vectors:
        assert len(vector) == 16

        assert math.isclose(
            sum(value * value for value in vector),
            1.0,
            rel_tol=1e-9,
        )


def test_embedding_order_preserved():
    first = execute(
        make_request(inputs=("first", "second"))
    )

    second = execute(
        make_request(inputs=("second", "first"))
    )

    assert first.vectors == tuple(
        reversed(second.vectors)
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"provider_id": "unknown"},
        {"model_id": "unknown"},
    ],
)
def test_unsupported_embedding_model(changes):
    with pytest.raises(ProviderRejected):
        execute(make_request(**changes))


@pytest.mark.parametrize(
    "inputs",
    [
        (),
        ("",),
        ("   ",),
        ("x" * 8001,),
        tuple("text" for _ in range(33)),
        tuple("x" * 8000 for _ in range(5)),
        (123,),
    ],
)
def test_invalid_embedding_inputs(inputs):
    with pytest.raises(ValidationError):
        make_request(inputs=inputs)


@pytest.mark.parametrize(
    "changes",
    [
        {"dimensions": 32},
        {"vectors": ()},
        {"vectors": ((0.0,) * 16,)},
        {"vectors": ((1.0,) * 15,)},
        {"vectors": ((float("nan"),) * 16,)},
        {"vectors": ((float("inf"),) * 16,)},
        {"vectors": ((2.0,) * 16,)},
        {"evidence_type": "provider"},
    ],
)
def test_invalid_embedding_response(changes):
    response = execute(make_request())

    values = response.model_dump()
    values.update(changes)

    with pytest.raises(ValidationError):
        EmbeddingResponse(**values)


def test_embedding_does_not_echo_input():
    private_value = "PRIVATE_SYNTHETIC_PAPER_CONTENT"

    response = execute(
        make_request(inputs=(private_value,))
    )

    assert private_value not in repr(response)
