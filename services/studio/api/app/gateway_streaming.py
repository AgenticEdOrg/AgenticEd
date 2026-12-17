import asyncio
from dataclasses import dataclass
from typing import AsyncIterator, Literal
from uuid import UUID

from .ai_gateway import GatewayIdentity, MockAIGateway
from .provider_contracts import (
    ChatRequest,
    ProviderUsage,
)


@dataclass(frozen=True, slots=True)
class StreamEvent:
    request_id: UUID
    sequence: int
    event: Literal["delta", "completed"]
    text: str = ""
    usage: ProviderUsage | None = None
    finish_reason: str | None = None
    evidence_type: Literal["mock"] = "mock"


class MockGatewayStreaming:
    """Buffered mock streaming through the shared gateway."""

    def __init__(self, gateway: MockAIGateway):
        self._gateway = gateway

    async def stream(
        self,
        identity: GatewayIdentity,
        request: ChatRequest,
        credential_session_id: UUID | None = None,
    ) -> AsyncIterator[StreamEvent]:

        response = await self._gateway.complete(
            identity,
            request,
            credential_session_id,
        )

        words = response.text.split()

        for index, word in enumerate(words):
            await asyncio.sleep(0)

            yield StreamEvent(
                request_id=response.request_id,
                sequence=index,
                event="delta",
                text=word if index == 0 else " " + word,
            )

        yield StreamEvent(
            request_id=response.request_id,
            sequence=len(words),
            event="completed",
            usage=response.usage,
            finish_reason=response.finish_reason,
        )
