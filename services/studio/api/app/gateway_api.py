import os
import json
from dataclasses import asdict
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    Request,
)
from fastapi.routing import APIRoute
from fastapi.exceptions import RequestValidationError
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from .ai_gateway import GatewayIdentity
from .gateway_identity import get_gateway_identity
from .gateway_extended import ExtendedMockGateway
from .gateway_streaming import MockGatewayStreaming
from .gateway_capabilities import list_gateway_capabilities
from .gateway_usage import GatewayUsageService
from .budget_engine import InMemoryBudgetEngine
from .budget_contracts import (
    BudgetPolicy,
    BudgetError,
    BudgetDisabled,
    BudgetExceeded,
    BudgetStoreUnavailable,
    DuplicateRequest,
    RateLimitExceeded,
    ConcurrencyLimitExceeded,
)
from .credential_sessions import (
    InMemoryCredentialManager,
    CredentialError,
    CredentialUnavailable,
)
from .provider_contracts import (
    ChatRequest,
    ProviderError,
    ProviderRejected,
    ProviderTimeout,
)
from .provider_extended import EmbeddingRequest


def api_error(status, code, message):
    return HTTPException(
        status_code=status,
        detail={
            "code": code,
            "message": message,
        },
    )


class SafeGatewayRoute(APIRoute):

    def get_route_handler(self):
        original = super().get_route_handler()

        async def handler(request: Request):
            try:
                return await original(request)

            except RequestValidationError:
                raise api_error(
                    422,
                    "invalid_request",
                    "Invalid AI request.",
                ) from None

            except BudgetDisabled:
                raise api_error(
                    503,
                    "execution_disabled",
                    "AI execution disabled.",
                ) from None

            except BudgetExceeded:
                raise api_error(
                    429,
                    "budget_exceeded",
                    "AI budget limit exceeded.",
                ) from None

            except (
                RateLimitExceeded,
                ConcurrencyLimitExceeded,
            ):
                raise api_error(
                    429,
                    "execution_limit",
                    "AI execution limit exceeded.",
                ) from None

            except DuplicateRequest:
                raise api_error(
                    409,
                    "duplicate_request",
                    "Request already registered.",
                ) from None

            except CredentialUnavailable:
                raise api_error(
                    404,
                    "credential_unavailable",
                    "Credential session unavailable.",
                ) from None

            except (CredentialError, ProviderRejected):
                raise api_error(
                    422,
                    "request_rejected",
                    "AI request rejected.",
                ) from None

            except ProviderTimeout:
                raise api_error(
                    504,
                    "provider_timeout",
                    "AI execution timed out.",
                ) from None

            except (BudgetError, ProviderError):
                raise api_error(
                    503,
                    "execution_unavailable",
                    "AI execution unavailable.",
                ) from None

        return handler


router = APIRouter(
    prefix="/v1",
    route_class=SafeGatewayRoute,
)


# Synthetic local testing limits only.
# These are not approved production spending limits.

budget = InMemoryBudgetEngine(
    BudgetPolicy(
        enabled=True,
        daily_workspace_limit=10000,
        monthly_workspace_limit=100000,
        daily_global_limit=100000,
        monthly_global_limit=1000000,
        workspace_concurrency_limit=2,
        global_concurrency_limit=10,
        workspace_requests_per_minute=20,
        global_requests_per_minute=100,
        max_reservations=10000,
    )
)

credentials = InMemoryCredentialManager()
gateway = ExtendedMockGateway(budget, credentials)
usage_service = GatewayUsageService(budget)


async def require_mock_enabled():
    if os.getenv("STUDIO_ENABLE_MOCK_AI") != "1":
        raise api_error(
            503,
            "mock_disabled",
            "Mock AI API is disabled.",
        )


async def authorized_identity(
    enabled: None = Depends(require_mock_enabled),
    identity: GatewayIdentity = Depends(
        get_gateway_identity
    ),
):
    return identity


class CredentialCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
    )

    provider_id: str = Field(
        min_length=1,
        max_length=100,
    )

    secret: str = Field(
        min_length=1,
        max_length=4096,
        repr=False,
    )

    ttl_seconds: int = Field(
        default=900,
        ge=1,
        le=3600,
    )


class ChatEnvelope(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request: ChatRequest
    credential_session_id: UUID | None = None


class EmbeddingEnvelope(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request: EmbeddingRequest
    credential_session_id: UUID | None = None


async def parse_envelope(request, schema):
    # JSON-mode validation preserves strict provider contracts
    # while accepting JSON arrays and UUID strings.

    try:
        return schema.model_validate_json(
            await request.body()
        )

    except ValueError:
        raise api_error(
            422,
            "invalid_request",
            "Invalid AI request.",
        ) from None


@router.get("/capabilities")
async def capabilities(
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    return {
        "schema_version": "1.0",
        "evidence_type": "mock",
        "live_enabled": False,
        "capabilities": [
            asdict(item)
            for item in list_gateway_capabilities()
        ],
    }


@router.post("/credential-sessions", status_code=201)
async def create_credential(
    request: CredentialCreate,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    session = credentials.create(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        request.provider_id,
        request.secret,
        request.ttl_seconds,
    )

    return {
        "schema_version": "1.0",
        "session_id": session.session_id,
        "provider_id": session.provider_id,
        "expires_at": session.expires_at,
        "evidence_type": "mock",
    }


@router.delete(
    "/credential-sessions/{session_id}",
    status_code=204,
)
async def revoke_credential(
    session_id: UUID,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    credentials.revoke(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        session_id,
    )

    return Response(status_code=204)


@router.get("/usage")
async def usage(
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    return {
        "schema_version": "1.0",
        **asdict(
            usage_service.get_usage(identity)
        ),
    }


@router.post("/ai/chat")
async def chat(
    request: Request,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    envelope = await parse_envelope(
        request, ChatEnvelope
    )

    result = await gateway.complete(
        identity,
        envelope.request,
        envelope.credential_session_id,
    )

    return {
        "schema_version": "1.0",
        "result": result.model_dump(mode="json"),
    }


@router.post("/ai/structured")
async def structured(
    request: Request,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    envelope = await parse_envelope(
        request, ChatEnvelope
    )

    result = await gateway.structured(
        identity,
        envelope.request,
        envelope.credential_session_id,
    )

    return {
        "schema_version": "1.0",
        "response": result.response.model_dump(
            mode="json"
        ),
        "analysis": result.analysis.model_dump(
            mode="json"
        ),
    }


@router.post("/ai/embeddings")
async def embeddings(
    request: Request,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    envelope = await parse_envelope(
        request, EmbeddingEnvelope
    )

    result = await gateway.embed(
        identity,
        envelope.request,
        envelope.credential_session_id,
    )

    return {
        "schema_version": "1.0",
        "result": result.model_dump(mode="json"),
    }


@router.post("/ai/stream")
async def stream(
    request: Request,
    identity: GatewayIdentity = Depends(
        authorized_identity
    ),
):
    envelope = await parse_envelope(
        request, ChatEnvelope
    )

    iterator = MockGatewayStreaming(gateway).stream(
        identity,
        envelope.request,
        envelope.credential_session_id,
    )

    # Complete gateway validation and budget reconciliation
    # before sending HTTP streaming headers.

    try:
        first = await anext(iterator)

    except BaseException:
        await iterator.aclose()
        raise

    def serialize(event):
        payload = asdict(event)

        if event.usage is not None:
            payload["usage"] = event.usage.model_dump(
                mode="json"
            )

        payload["request_id"] = str(event.request_id)
        payload["schema_version"] = "1.0"

        return json.dumps(payload) + "\n"

    async def generate():
        try:
            yield serialize(first)

            async for event in iterator:
                yield serialize(event)

        finally:
            await iterator.aclose()

    return StreamingResponse(
        generate(),
        media_type="application/x-ndjson",
        headers={
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    )
