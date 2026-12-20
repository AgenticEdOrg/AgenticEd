from .provider_contracts import (
    ChatRequest,
    ChatResponse,
    ProviderCapability,
    ProviderMode,
    ProviderModel,
    ProviderRejected,
    ProviderUsage,
)
from .provider_registry import ProviderRegistry


MOCK_MODEL = ProviderModel(
    provider_id="mock",
    model_id="mock-chat-v1",
    capabilities=frozenset({
        ProviderCapability.CHAT,
    }),
    modes=frozenset({
        ProviderMode.MANAGED,
        ProviderMode.BYOK,
    }),
    max_input_tokens=8192,
    max_output_tokens=1024,
)


def create_mock_registry() -> ProviderRegistry:
    return ProviderRegistry((MOCK_MODEL,))


class MockChatProvider:

    def __init__(self):
        self._registry = create_mock_registry()

    async def complete(
        self,
        request: ChatRequest,
    ) -> ChatResponse:

        model = self._registry.resolve(
            request.provider_id,
            request.model_id,
            request.mode,
            ProviderCapability.CHAT,
        )

        input_tokens = sum(
            len(message.content.split())
            for message in request.messages
        )

        if input_tokens > model.max_input_tokens:
            raise ProviderRejected("Input limit exceeded.")

        if request.max_output_tokens > model.max_output_tokens:
            raise ProviderRejected("Output limit exceeded.")

        words = (
            "Mock response for local AI gateway testing only."
        ).split()

        output_words = words[:request.max_output_tokens]

        return ChatResponse(
            request_id=request.request_id,
            provider_id=request.provider_id,
            model_id=request.model_id,
            mode=request.mode,
            text=" ".join(output_words),
            usage=ProviderUsage(
                input_tokens=input_tokens,
                output_tokens=len(output_words),
                source="estimated",
            ),
            finish_reason=(
                "length"
                if len(output_words) < len(words)
                else "stop"
            ),
            evidence_type="mock",
        )
