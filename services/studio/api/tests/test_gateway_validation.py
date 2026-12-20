import asyncio
from uuid import uuid4

import pytest

from app.ai_gateway import GatewayIdentity, MockAIGateway
from app.budget_contracts import BudgetPolicy, ReservationStatus
from app.budget_engine import InMemoryBudgetEngine
from app.credential_sessions import InMemoryCredentialManager
from app.provider_contracts import (
    ChatMessage,
    ChatRequest,
    ProviderMode,
    ProviderInvalidResponse,
)


@pytest.fixture
def setup():
    budget = InMemoryBudgetEngine(
        BudgetPolicy(
            enabled=True,
            daily_workspace_limit=1000,
            monthly_workspace_limit=5000,
            daily_global_limit=10000,
            monthly_global_limit=50000,
            workspace_concurrency_limit=10,
            global_concurrency_limit=100,
            workspace_requests_per_minute=100,
        )
    )

    gateway = MockAIGateway(
        budget,
        InMemoryCredentialManager(),
    )

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    request = ChatRequest(
        request_id=uuid4(),
        provider_id="mock",
        model_id="mock-chat-v1",
        mode=ProviderMode.MANAGED,
        messages=(
            ChatMessage(
                role="user",
                content="Explain attention mechanisms.",
            ),
        ),
        max_output_tokens=100,
    )

    return gateway, budget, identity, request


@pytest.mark.parametrize(
    "field,value",
    [
        ("text", ""),
        ("text", None),
        ("text", 123),
        ("text", "x" * 200001),
        ("finish_reason", "invalid"),
        ("finish_reason", "length"),
        ("evidence_type", "unknown"),
        ("usage", None),
        ("usage", {}),
        ("request_id", "invalid"),
        ("provider_id", ""),
        ("mode", "invalid"),
    ],
)
def test_malformed_response(
    setup, monkeypatch, field, value
):
    gateway, budget, identity, request = setup

    original = gateway._provider.complete

    async def malformed(req):
        response = await original(req)

        return response.model_copy(
            update={field: value}
        )

    monkeypatch.setattr(
        gateway._provider, "complete", malformed
    )

    with pytest.raises(ProviderInvalidResponse):
        asyncio.run(
            gateway.complete(identity, request)
        )

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.UNCERTAIN
    assert reservation.actual_cost_microusd is None


@pytest.mark.parametrize(
    "field,value",
    [
        ("input_tokens", -1),
        ("output_tokens", -1),
        ("input_tokens", True),
        ("output_tokens", True),
        ("input_tokens", "3"),
        ("output_tokens", "8"),
        ("output_tokens", 100_000_001),
        ("source", "invalid"),
        ("source", "reported"),
    ],
)
def test_malformed_usage(
    setup, monkeypatch, field, value
):
    gateway, budget, identity, request = setup

    original = gateway._provider.complete

    async def malformed(req):
        response = await original(req)

        usage = response.usage.model_copy(
            update={field: value}
        )

        return response.model_copy(
            update={"usage": usage}
        )

    monkeypatch.setattr(
        gateway._provider, "complete", malformed
    )

    with pytest.raises(ProviderInvalidResponse):
        asyncio.run(
            gateway.complete(identity, request)
        )

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_whitespace_only_response(setup, monkeypatch):
    gateway, budget, identity, request = setup

    original = gateway._provider.complete

    async def malformed(req):
        response = await original(req)

        usage = response.usage.model_copy(
            update={"output_tokens": 0}
        )

        return response.model_copy(
            update={
                "text": "   ",
                "usage": usage,
            }
        )

    monkeypatch.setattr(
        gateway._provider, "complete", malformed
    )

    with pytest.raises(ProviderInvalidResponse):
        asyncio.run(
            gateway.complete(identity, request)
        )

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_schema_error_redaction(setup, monkeypatch):
    gateway, _, identity, request = setup

    original = gateway._provider.complete
    private_value = "PRIVATE_SYNTHETIC_RESPONSE_VALUE"

    async def malformed(req):
        response = await original(req)

        return response.model_copy(
            update={"finish_reason": private_value}
        )

    monkeypatch.setattr(
        gateway._provider, "complete", malformed
    )

    with pytest.raises(ProviderInvalidResponse) as error:
        asyncio.run(
            gateway.complete(identity, request)
        )

    assert private_value not in str(error.value)
    assert error.value.__suppress_context__ is True


@pytest.mark.parametrize("limit", [1, 4, 8, 100])
def test_valid_response_preserved(setup, limit):
    gateway, budget, identity, request = setup

    request = request.model_copy(
        update={"max_output_tokens": limit}
    )

    response = asyncio.run(
        gateway.complete(identity, request)
    )

    assert response.usage.output_tokens == min(limit, 8)
    assert response.evidence_type == "mock"

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.RECONCILED
