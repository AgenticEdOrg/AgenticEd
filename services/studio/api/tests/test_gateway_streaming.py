import asyncio
from uuid import uuid4

import pytest

from app.ai_gateway import GatewayIdentity, MockAIGateway
from app.budget_contracts import (
    BudgetPolicy,
    BudgetDisabled,
    BudgetStoreUnavailable,
    DuplicateRequest,
    ReservationStatus,
)
from app.budget_engine import InMemoryBudgetEngine
from app.credential_sessions import (
    InMemoryCredentialManager,
    CredentialUnavailable,
)
from app.gateway_streaming import MockGatewayStreaming
from app.provider_contracts import (
    ChatMessage,
    ChatRequest,
    ProviderMode,
    ProviderRejected,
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

    credentials = InMemoryCredentialManager()
    gateway = MockAIGateway(budget, credentials)
    streaming = MockGatewayStreaming(gateway)

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    return streaming, budget, credentials, identity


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


async def collect(streaming, identity, request, session=None):
    return [
        event
        async for event in streaming.stream(
            identity, request, session
        )
    ]


def test_stream_reconstructs_response(setup):
    streaming, _, _, identity = setup

    events = asyncio.run(
        collect(streaming, identity, make_request())
    )

    text = "".join(
        event.text for event in events
        if event.event == "delta"
    )

    assert text == (
        "Mock response for local AI gateway testing only."
    )

    assert events[-1].event == "completed"
    assert events[-1].usage.output_tokens == 8


def test_event_sequence(setup):
    streaming, _, _, identity = setup

    events = asyncio.run(
        collect(streaming, identity, make_request())
    )

    assert [e.sequence for e in events] == list(range(9))


def test_request_id_preserved(setup):
    streaming, _, _, identity = setup
    request = make_request()

    events = asyncio.run(
        collect(streaming, identity, request)
    )

    assert all(
        e.request_id == request.request_id
        for e in events
    )


def test_mock_evidence_preserved(setup):
    streaming, _, _, identity = setup

    events = asyncio.run(
        collect(streaming, identity, make_request())
    )

    assert all(e.evidence_type == "mock" for e in events)


@pytest.mark.parametrize("limit", [1, 2, 4, 7, 8, 100])
def test_stream_output_limit(setup, limit):
    streaming, _, _, identity = setup

    events = asyncio.run(
        collect(
            streaming,
            identity,
            make_request(max_output_tokens=limit),
        )
    )

    deltas = [
        e for e in events if e.event == "delta"
    ]

    assert len(deltas) == min(limit, 8)

    assert events[-1].usage.output_tokens == min(limit, 8)

    assert events[-1].finish_reason == (
        "length" if limit < 8 else "stop"
    )


def test_reconciled_before_first_event(setup):
    streaming, budget, _, identity = setup

    async def scenario():
        stream = streaming.stream(
            identity, make_request()
        )

        try:
            first = await anext(stream)

            assert first.event == "delta"

            reservation, = budget.list_workspace(
                identity.workspace_id
            )

            assert (
                reservation.status
                == ReservationStatus.RECONCILED
            )

            assert reservation.actual_cost_microusd == 19

        finally:
            await stream.aclose()

    asyncio.run(scenario())


def test_single_reservation_per_stream(setup):
    streaming, budget, _, identity = setup

    asyncio.run(
        collect(streaming, identity, make_request())
    )

    assert len(
        budget.list_workspace(identity.workspace_id)
    ) == 1


def test_stream_closed_early(setup):
    streaming, budget, _, identity = setup

    async def scenario():
        stream = streaming.stream(
            identity, make_request()
        )

        first = await anext(stream)
        assert first.event == "delta"

        await stream.aclose()

        with pytest.raises(StopAsyncIteration):
            await anext(stream)

    asyncio.run(scenario())

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.RECONCILED
    assert reservation.actual_cost_microusd == 19


def test_disabled_budget_blocks_stream(setup):
    streaming, budget, _, identity = setup

    budget.set_enabled(False)

    with pytest.raises(BudgetDisabled):
        asyncio.run(
            collect(streaming, identity, make_request())
        )


def test_unavailable_budget_blocks_stream(setup):
    streaming, budget, _, identity = setup

    budget.set_available(False)

    with pytest.raises(BudgetStoreUnavailable):
        asyncio.run(
            collect(streaming, identity, make_request())
        )


def test_duplicate_stream_rejected(setup):
    streaming, _, _, identity = setup
    request = make_request()

    asyncio.run(
        collect(streaming, identity, request)
    )

    with pytest.raises(DuplicateRequest):
        asyncio.run(
            collect(streaming, identity, request)
        )


def test_byok_requires_credential(setup):
    streaming, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        asyncio.run(
            collect(
                streaming,
                identity,
                make_request(mode=ProviderMode.BYOK),
            )
        )

    assert budget.list_workspace(identity.workspace_id) == ()


def test_byok_stream(setup):
    streaming, budget, credentials, identity = setup

    session = credentials.create(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        "mock",
        "mock-test-stream-credential",
    )

    events = asyncio.run(
        collect(
            streaming,
            identity,
            make_request(mode=ProviderMode.BYOK),
            session.session_id,
        )
    )

    assert events[-1].event == "completed"

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.request.mode == ProviderMode.BYOK


def test_revoked_credential_blocks_stream(setup):
    streaming, _, credentials, identity = setup

    session = credentials.create(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        "mock",
        "mock-test-stream-credential",
    )

    credentials.revoke(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        session.session_id,
    )

    with pytest.raises(CredentialUnavailable):
        asyncio.run(
            collect(
                streaming,
                identity,
                make_request(mode=ProviderMode.BYOK),
                session.session_id,
            )
        )


def test_cancel_before_provider_completion(setup, monkeypatch):
    streaming, budget, _, identity = setup

    async def scenario():
        started = asyncio.Event()

        async def slow_provider(request):
            started.set()
            await asyncio.sleep(60)

        monkeypatch.setattr(
            streaming._gateway._provider,
            "complete",
            slow_provider,
        )

        task = asyncio.create_task(
            collect(streaming, identity, make_request())
        )

        await asyncio.wait_for(started.wait(), timeout=2)

        task.cancel()

        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())

    reservation, = budget.list_workspace(
        identity.workspace_id
    )

    assert reservation.status == ReservationStatus.UNCERTAIN
