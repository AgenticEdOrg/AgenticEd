from dataclasses import dataclass
from typing import Literal

from .provider_contracts import (
    ProviderModel,
    ProviderMode,
    ProviderCapability,
)
from .provider_registry import ProviderRegistry
from .mock_provider import MOCK_MODEL
from .provider_extended import EMBEDDING_DIMENSIONS


MOCK_EMBEDDING_MODEL = ProviderModel(
    provider_id="mock",
    model_id="mock-embedding-v1",
    capabilities=frozenset({
        ProviderCapability.EMBEDDINGS,
    }),
    modes=frozenset({
        ProviderMode.MANAGED,
        ProviderMode.BYOK,
    }),
    max_input_tokens=8192,
    max_output_tokens=1,
)


def create_gateway_registry():
    return ProviderRegistry((
        MOCK_MODEL,
        MOCK_EMBEDDING_MODEL,
    ))


@dataclass(frozen=True, slots=True)
class GatewayCapability:
    provider_id: str
    model_id: str
    capability: str
    modes: tuple[str, ...]
    max_input_tokens: int
    max_output_tokens: int
    implementation: str
    embedding_dimensions: int | None = None
    evidence_type: Literal["mock"] = "mock"
    live_enabled: bool = False


def list_gateway_capabilities():
    registry = create_gateway_registry()

    result = []

    for model in registry.list_models():
        modes = tuple(
            sorted(mode.value for mode in model.modes)
        )

        common = {
            "provider_id": model.provider_id,
            "model_id": model.model_id,
            "modes": modes,
            "max_input_tokens": model.max_input_tokens,
        }

        if ProviderCapability.CHAT in model.capabilities:
            result.extend((
                GatewayCapability(
                    **common,
                    capability="chat",
                    max_output_tokens=model.max_output_tokens,
                    implementation="deterministic_mock",
                ),
                GatewayCapability(
                    **common,
                    capability="streaming",
                    max_output_tokens=model.max_output_tokens,
                    implementation="buffered_mock",
                ),
                GatewayCapability(
                    **common,
                    capability="structured_output",
                    max_output_tokens=model.max_output_tokens,
                    implementation="fixed_schema_mock",
                ),
            ))

        if ProviderCapability.EMBEDDINGS in model.capabilities:
            result.append(
                GatewayCapability(
                    **common,
                    capability="embeddings",
                    max_output_tokens=0,
                    implementation="hash_vector_mock",
                    embedding_dimensions=EMBEDDING_DIMENSIONS,
                )
            )

    return tuple(result)
