from enum import Enum
from typing import Annotated, Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ProviderMode(str, Enum):
    MANAGED = "managed"
    BYOK = "byok"


class ProviderCapability(str, Enum):
    CHAT = "chat"
    STREAMING = "streaming"
    STRUCTURED_OUTPUT = "structured_output"
    EMBEDDINGS = "embeddings"


Identifier = Annotated[
    str,
    Field(
        min_length=1,
        max_length=100,
        pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$",
    ),
]

TokenCount = Annotated[int, Field(ge=0, le=100_000_000)]


class Contract(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        frozen=True,
        strict=True,
        allow_inf_nan=False,
    )


class ProviderModel(Contract):
    provider_id: Identifier
    model_id: Identifier
    capabilities: frozenset[ProviderCapability]
    modes: frozenset[ProviderMode]
    max_input_tokens: Annotated[int, Field(gt=0, le=10_000_000)]
    max_output_tokens: Annotated[int, Field(gt=0, le=1_000_000)]

    @model_validator(mode="after")
    def validate_capabilities(self):
        if not self.capabilities or not self.modes:
            raise ValueError("Capabilities and modes are required.")

        if (
            ProviderCapability.STREAMING in self.capabilities
            or ProviderCapability.STRUCTURED_OUTPUT in self.capabilities
        ) and ProviderCapability.CHAT not in self.capabilities:
            raise ValueError("Chat capability is required.")

        return self


class ChatMessage(Contract):
    role: Literal["system", "user", "assistant"]
    content: Annotated[str, Field(min_length=1, max_length=100_000)]


class ChatRequest(Contract):
    request_id: UUID
    provider_id: Identifier
    model_id: Identifier
    mode: ProviderMode
    messages: Annotated[
        tuple[ChatMessage, ...],
        Field(min_length=1, max_length=100),
    ]
    max_output_tokens: Annotated[int, Field(gt=0, le=1_000_000)]

    @model_validator(mode="after")
    def validate_messages(self):
        if not any(
            message.role == "user" for message in self.messages
        ):
            raise ValueError("A user message is required.")

        if sum(len(m.content) for m in self.messages) > 200_000:
            raise ValueError("Combined message size exceeds limit.")

        return self


class ProviderUsage(Contract):
    input_tokens: TokenCount
    output_tokens: TokenCount
    source: Literal["reported", "estimated"]

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens


class ChatResponse(Contract):
    request_id: UUID
    provider_id: Identifier
    model_id: Identifier
    mode: ProviderMode
    text: Annotated[str, Field(min_length=1, max_length=200_000)]
    usage: ProviderUsage
    finish_reason: Literal["stop", "length"]
    evidence_type: Literal["mock", "provider"]


class ProviderError(RuntimeError):
    pass


class ProviderUnavailable(ProviderError):
    pass


class ProviderTimeout(ProviderError):
    pass


class ProviderRejected(ProviderError):
    pass


class ProviderInvalidResponse(ProviderError):
    pass


class ChatProvider(Protocol):

    async def complete(
        self,
        request: ChatRequest,
    ) -> ChatResponse:
        ...
