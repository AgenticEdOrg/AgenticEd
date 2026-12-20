import asyncio
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.provider_contracts import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    ProviderCapability,
    ProviderMode,
    ProviderModel,
    ProviderRejected,
    ProviderUsage,
)
from app.provider_registry import ProviderRegistry
from app.mock_provider import (
    MOCK_MODEL,
    MockChatProvider,
    create_mock_registry,
)


def make_request(**changes):
    values = {
        "request_id": uuid4(),
        "provider_id": "mock",
        "model_id": "mock-chat-v1",
        "mode": ProviderMode.MANAGED,
        "messages": (
            ChatMessage(
                role="user",
                content="Explain attention mechanisms.",
            ),
        ),
        "max_output_tokens": 100,
    }

    values.update(changes)
    return ChatRequest(**values)


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_mock_execution(mode):
    request = make_request(mode=mode)
    response = asyncio.run(
        MockChatProvider().complete(request)
    )

    assert response.request_id == request.request_id
    assert response.provider_id == request.provider_id
    assert response.model_id == request.model_id
    assert response.mode == mode
    assert response.evidence_type == "mock"
    assert response.usage.source == "estimated"
    assert response.usage.input_tokens == 3
    assert response.usage.output_tokens == 8
    assert response.usage.total_tokens == 11
    assert response.finish_reason == "stop"


def test_deterministic_response():
    request = make_request()
    provider = MockChatProvider()

    first = asyncio.run(provider.complete(request))
    second = asyncio.run(provider.complete(request))

    assert first == second


@pytest.mark.parametrize("limit", [1, 2, 4, 7])
def test_output_truncation(limit):
    response = asyncio.run(
        MockChatProvider().complete(
            make_request(max_output_tokens=limit)
        )
    )

    assert response.usage.output_tokens == limit
    assert len(response.text.split()) == limit
    assert response.finish_reason == "length"


@pytest.mark.parametrize("limit", [8, 100, 1024])
def test_complete_output(limit):
    response = asyncio.run(
        MockChatProvider().complete(
            make_request(max_output_tokens=limit)
        )
    )

    assert response.usage.output_tokens == 8
    assert response.finish_reason == "stop"


@pytest.mark.parametrize(
    "changes",
    [
        {"provider_id": "unknown"},
        {"model_id": "unknown-model"},
        {"max_output_tokens": 1025},
    ],
)
def test_provider_rejection(changes):
    with pytest.raises(ProviderRejected):
        asyncio.run(
            MockChatProvider().complete(
                make_request(**changes)
            )
        )


def test_input_token_limit():
    message = ChatMessage(
        role="user",
        content="word " * 8193,
    )

    with pytest.raises(ProviderRejected):
        asyncio.run(
            MockChatProvider().complete(
                make_request(messages=(message,))
            )
        )


def test_input_token_boundary():
    message = ChatMessage(
        role="user",
        content="word " * 8192,
    )

    response = asyncio.run(
        MockChatProvider().complete(
            make_request(messages=(message,))
        )
    )

    assert response.usage.input_tokens == 8192


@pytest.mark.parametrize(
    "changes",
    [
        {"provider_id": ""},
        {"provider_id": "invalid provider"},
        {"model_id": ""},
        {"mode": "invalid"},
        {"max_output_tokens": 0},
        {"max_output_tokens": -1},
        {"max_output_tokens": True},
        {"max_output_tokens": "100"},
        {"max_output_tokens": 1_000_001},
        {"messages": ()},
        {"unexpected_field": "value"},
        {"request_id": "invalid"},
    ],
)
def test_invalid_request(changes):
    with pytest.raises(ValidationError):
        make_request(**changes)


def test_user_message_required():
    with pytest.raises(ValidationError):
        make_request(
            messages=(
                ChatMessage(
                    role="system",
                    content="System instructions",
                ),
            )
        )


def test_combined_message_size():
    messages = tuple(
        ChatMessage(
            role="user",
            content="x" * 100_000,
        )
        for _ in range(3)
    )

    with pytest.raises(ValidationError):
        make_request(messages=messages)


@pytest.mark.parametrize(
    "role,content",
    [
        ("invalid", "hello"),
        ("user", ""),
        ("user", "x" * 100_001),
    ],
)
def test_invalid_message(role, content):
    with pytest.raises(ValidationError):
        ChatMessage(role=role, content=content)


def test_registry_listing():
    registry = create_mock_registry()

    assert registry.list_models() == (MOCK_MODEL,)


def test_registry_duplicate_model():
    with pytest.raises(ValueError):
        ProviderRegistry((MOCK_MODEL, MOCK_MODEL))


@pytest.mark.parametrize(
    "capability",
    [
        ProviderCapability.STREAMING,
        ProviderCapability.EMBEDDINGS,
        ProviderCapability.STRUCTURED_OUTPUT,
    ],
)
def test_unsupported_capability(capability):
    with pytest.raises(ProviderRejected):
        create_mock_registry().resolve(
            "mock",
            "mock-chat-v1",
            ProviderMode.MANAGED,
            capability,
        )


def test_unsupported_mode():
    model = ProviderModel(
        provider_id="mock",
        model_id="managed-only",
        capabilities=frozenset({
            ProviderCapability.CHAT,
        }),
        modes=frozenset({
            ProviderMode.MANAGED,
        }),
        max_input_tokens=100,
        max_output_tokens=100,
    )

    registry = ProviderRegistry((model,))

    with pytest.raises(ProviderRejected):
        registry.resolve(
            "mock",
            "managed-only",
            ProviderMode.BYOK,
            ProviderCapability.CHAT,
        )


@pytest.mark.parametrize(
    "changes",
    [
        {"capabilities": frozenset()},
        {"modes": frozenset()},
        {"max_input_tokens": 0},
        {"max_output_tokens": 0},
        {
            "capabilities": frozenset({
                ProviderCapability.STREAMING,
            }),
        },
    ],
)
def test_invalid_model(changes):
    values = MOCK_MODEL.model_dump()
    values.update(changes)

    with pytest.raises(ValidationError):
        ProviderModel(**values)


@pytest.mark.parametrize(
    "changes",
    [
        {"input_tokens": -1},
        {"output_tokens": -1},
        {"input_tokens": True},
        {"output_tokens": "8"},
        {"source": "unknown"},
    ],
)
def test_invalid_usage(changes):
    values = {
        "input_tokens": 3,
        "output_tokens": 8,
        "source": "estimated",
    }

    values.update(changes)

    with pytest.raises(ValidationError):
        ProviderUsage(**values)


@pytest.mark.parametrize(
    "changes",
    [
        {"text": ""},
        {"finish_reason": "unknown"},
        {"evidence_type": "unknown"},
    ],
)
def test_invalid_response(changes):
    response = asyncio.run(
        MockChatProvider().complete(make_request())
    )

    values = response.model_dump()
    values.update(changes)

    with pytest.raises(ValidationError):
        ChatResponse(**values)


def test_request_is_immutable():
    request = make_request()

    with pytest.raises(ValidationError):
        request.max_output_tokens = 500


def test_mock_does_not_echo_private_input():
    private_text = "PRIVATE_TEST_DOCUMENT_CONTENT"

    request = make_request(
        messages=(
            ChatMessage(
                role="user",
                content=private_text,
            ),
        )
    )

    response = asyncio.run(
        MockChatProvider().complete(request)
    )

    assert private_text not in response.text
