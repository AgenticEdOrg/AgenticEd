from dataclasses import asdict

import pytest

from app.gateway_capabilities import (
    create_gateway_registry,
    list_gateway_capabilities,
)
from app.provider_contracts import (
    ProviderCapability,
    ProviderMode,
    ProviderRejected,
)


def test_registry_contains_two_models():
    registry = create_gateway_registry()

    assert len(registry.list_models()) == 2


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_chat_resolution(mode):
    registry = create_gateway_registry()

    model = registry.resolve(
        "mock",
        "mock-chat-v1",
        mode,
        ProviderCapability.CHAT,
    )

    assert model.max_input_tokens == 8192
    assert model.max_output_tokens == 1024


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_embedding_resolution(mode):
    registry = create_gateway_registry()

    model = registry.resolve(
        "mock",
        "mock-embedding-v1",
        mode,
        ProviderCapability.EMBEDDINGS,
    )

    assert model.max_input_tokens == 8192


@pytest.mark.parametrize(
    "model,capability",
    [
        ("mock-chat-v1", ProviderCapability.EMBEDDINGS),
        ("mock-embedding-v1", ProviderCapability.CHAT),
        ("mock-chat-v1", ProviderCapability.STREAMING),
        (
            "mock-chat-v1",
            ProviderCapability.STRUCTURED_OUTPUT,
        ),
    ],
)
def test_unsupported_native_capability(model, capability):
    registry = create_gateway_registry()

    with pytest.raises(ProviderRejected):
        registry.resolve(
            "mock",
            model,
            ProviderMode.MANAGED,
            capability,
        )


def test_four_gateway_capabilities():
    capabilities = list_gateway_capabilities()

    assert len(capabilities) == 4

    assert {item.capability for item in capabilities} == {
        "chat",
        "streaming",
        "structured_output",
        "embeddings",
    }


def test_capabilities_support_both_modes():
    for item in list_gateway_capabilities():
        assert item.modes == ("byok", "managed")


def test_live_execution_disabled():
    for item in list_gateway_capabilities():
        assert item.live_enabled is False
        assert item.evidence_type == "mock"
        assert item.provider_id == "mock"


def test_streaming_label():
    item = next(
        item for item in list_gateway_capabilities()
        if item.capability == "streaming"
    )

    assert item.implementation == "buffered_mock"


def test_structured_output_label():
    item = next(
        item for item in list_gateway_capabilities()
        if item.capability == "structured_output"
    )

    assert item.implementation == "fixed_schema_mock"


def test_embedding_metadata():
    item = next(
        item for item in list_gateway_capabilities()
        if item.capability == "embeddings"
    )

    assert item.embedding_dimensions == 16
    assert item.max_output_tokens == 0
    assert item.implementation == "hash_vector_mock"


def test_catalogue_deterministic():
    assert (
        list_gateway_capabilities()
        == list_gateway_capabilities()
    )


def test_public_metadata_contains_no_credentials():
    result = repr([
        asdict(item)
        for item in list_gateway_capabilities()
    ])

    assert "secret" not in result
    assert "api_key" not in result
    assert "access_token" not in result
