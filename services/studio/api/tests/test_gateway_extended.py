import asyncio
from uuid import uuid4

import pytest

from app.ai_gateway import GatewayIdentity
from app.gateway_extended import ExtendedMockGateway
from app.budget_contracts import (
    BudgetPolicy,
    BudgetDisabled,
    BudgetExceeded,
    BudgetStoreUnavailable,
    DuplicateRequest,
    ReservationStatus,
)
from app.budget_engine import InMemoryBudgetEngine
from app.credential_sessions import (
    InMemoryCredentialManager,
    CredentialUnavailable,
)
from app.provider_contracts import (
    ChatMessage,
    ChatRequest,
    ProviderMode,
    ProviderRejected,
    ProviderInvalidResponse,
    ProviderTimeout,
    ProviderUnavailable,
)
from app.provider_extended import EmbeddingRequest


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
    gateway = ExtendedMockGateway(budget, credentials)

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    return gateway, budget, credentials, identity


def embedding_request(**changes):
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


def chat_request(**changes):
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


def credential(manager, identity):
    return manager.create(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        "mock",
        "mock-test-extended-security",
    )


def execute(gateway, identity, request, session=None):
    return asyncio.run(
        gateway.embed(identity, request, session)
    )


def records(budget, identity):
    return budget.list_workspace(identity.workspace_id)


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_embedding_execution(setup, mode):
    gateway, budget, manager, identity = setup

    session_id = None

    if mode == ProviderMode.BYOK:
        session_id = credential(
            manager, identity
        ).session_id

    response = execute(
        gateway,
        identity,
        embedding_request(mode=mode),
        session_id,
    )

    assert response.mode == mode
    assert response.dimensions == 16

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.RECONCILED
    assert reservation.request.mode == mode
    assert reservation.request.maximum_cost_microusd == 5
    assert reservation.actual_cost_microusd == 5


def test_missing_byok_credential(setup):
    gateway, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            embedding_request(mode=ProviderMode.BYOK),
        )

    assert records(budget, identity) == ()


def test_managed_rejects_credential(setup):
    gateway, budget, manager, identity = setup

    session = credential(manager, identity)

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            embedding_request(),
            session.session_id,
        )

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "field",
    ["workspace_id", "user_id", "auth_session_id"],
)
def test_embedding_identity_isolation(setup, field):
    gateway, budget, manager, identity = setup

    session = credential(manager, identity)

    values = {
        "workspace_id": identity.workspace_id,
        "user_id": identity.user_id,
        "auth_session_id": identity.auth_session_id,
    }

    values[field] = uuid4()
    other = GatewayIdentity(**values)

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            other,
            embedding_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, other) == ()


def test_revoked_embedding_credential(setup):
    gateway, budget, manager, identity = setup

    session = credential(manager, identity)

    manager.revoke(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        session.session_id,
    )

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            identity,
            embedding_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, identity) == ()


def test_expired_embedding_credential(setup, monkeypatch):
    gateway, budget, manager, identity = setup

    session = credential(manager, identity)

    monkeypatch.setattr(
        manager, "_now", lambda: session.expires_at
    )

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            identity,
            embedding_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "failure",
    ["disabled", "unavailable", "exhausted"],
)
def test_budget_failure_blocks_embeddings(
    setup, monkeypatch, failure
):
    gateway, budget, _, identity = setup

    calls = []

    async def provider(request):
        calls.append(request)
        raise AssertionError("Unexpected execution.")

    monkeypatch.setattr(
        gateway._embedding_provider, "embed", provider
    )

    request = embedding_request()

    if failure == "disabled":
        budget.set_enabled(False)
        expected = BudgetDisabled

    elif failure == "unavailable":
        budget.set_available(False)
        expected = BudgetStoreUnavailable

    else:
        request = embedding_request(
            inputs=("word " * 1001,)
        )
        expected = BudgetExceeded

    with pytest.raises(expected):
        execute(gateway, identity, request)

    assert calls == []


def test_duplicate_embedding_request(setup):
    gateway, budget, _, identity = setup

    request = embedding_request()

    execute(gateway, identity, request)

    with pytest.raises(DuplicateRequest):
        execute(gateway, identity, request)

    assert len(records(budget, identity)) == 1


def test_cross_capability_duplicate_request(setup):
    gateway, budget, _, identity = setup

    request_id = uuid4()

    execute(
        gateway,
        identity,
        embedding_request(request_id=request_id),
    )

    with pytest.raises(DuplicateRequest):
        asyncio.run(
            gateway.structured(
                identity,
                chat_request(request_id=request_id),
            )
        )

    assert len(records(budget, identity)) == 1


@pytest.mark.parametrize(
    "changes",
    [
        {"provider_id": "unknown"},
        {"model_id": "unknown"},
    ],
)
def test_unsupported_model(setup, changes):
    gateway, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            embedding_request(**changes),
        )

    assert records(budget, identity) == ()


def test_embedding_token_limit(setup):
    gateway, budget, _, identity = setup

    request = embedding_request(
        inputs=("x " * 4000, "x " * 4000, "x " * 193)
    )

    with pytest.raises(ProviderRejected):
        execute(gateway, identity, request)

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "field,value",
    [
        ("request_id", uuid4()),
        ("provider_id", "other"),
        ("model_id", "other"),
        ("mode", ProviderMode.BYOK),
        ("dimensions", 32),
        ("vectors", ()),
        ("vectors", ((0.0,) * 16,)),
        ("evidence_type", "provider"),
    ],
)
def test_malformed_embedding_response(
    setup, monkeypatch, field, value
):
    gateway, budget, _, identity = setup

    original = gateway._embedding_provider.embed

    async def malformed(request):
        response = await original(request)

        return response.model_copy(
            update={field: value}
        )

    monkeypatch.setattr(
        gateway._embedding_provider, "embed", malformed
    )

    with pytest.raises(ProviderInvalidResponse):
        execute(
            gateway, identity, embedding_request()
        )

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_embedding_timeout(setup, monkeypatch):
    gateway, budget, _, identity = setup

    async def slow_provider(request):
        await asyncio.sleep(60)

    monkeypatch.setattr(
        gateway._embedding_provider,
        "embed",
        slow_provider,
    )

    monkeypatch.setattr(
        gateway, "TIMEOUT_SECONDS", 0.01
    )

    with pytest.raises(ProviderTimeout):
        execute(
            gateway, identity, embedding_request()
        )

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_embedding_cancellation(setup, monkeypatch):
    gateway, budget, _, identity = setup

    async def scenario():
        started = asyncio.Event()

        async def slow_provider(request):
            started.set()
            await asyncio.sleep(60)

        monkeypatch.setattr(
            gateway._embedding_provider,
            "embed",
            slow_provider,
        )

        task = asyncio.create_task(
            gateway.embed(
                identity, embedding_request()
            )
        )

        await asyncio.wait_for(
            started.wait(), timeout=2
        )

        task.cancel()

        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_embedding_error_redaction(setup, monkeypatch):
    gateway, budget, _, identity = setup

    private_value = "PRIVATE_SYNTHETIC_EMBEDDING_ERROR"

    async def failing_provider(request):
        raise RuntimeError(private_value)

    monkeypatch.setattr(
        gateway._embedding_provider,
        "embed",
        failing_provider,
    )

    with pytest.raises(ProviderUnavailable) as error:
        execute(
            gateway, identity, embedding_request()
        )

    assert private_value not in str(error.value)

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_store_failure_during_embedding(setup, monkeypatch):
    gateway, budget, _, identity = setup

    original = gateway._embedding_provider.embed

    async def provider(request):
        response = await original(request)
        budget.set_available(False)
        return response

    monkeypatch.setattr(
        gateway._embedding_provider, "embed", provider
    )

    with pytest.raises(BudgetStoreUnavailable):
        execute(
            gateway, identity, embedding_request()
        )

    budget.set_available(True)

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.DISPATCHED


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_structured_execution(setup, mode):
    gateway, budget, manager, identity = setup

    session_id = None

    if mode == ProviderMode.BYOK:
        session_id = credential(
            manager, identity
        ).session_id

    result = asyncio.run(
        gateway.structured(
            identity,
            chat_request(mode=mode),
            session_id,
        )
    )

    assert result.analysis.evidence_type == "mock"
    assert result.response.mode == mode

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.RECONCILED


def test_structured_no_funded_fallback(setup):
    gateway, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        asyncio.run(
            gateway.structured(
                identity,
                chat_request(mode=ProviderMode.BYOK),
            )
        )

    assert records(budget, identity) == ()


def test_structured_budget_disabled(setup):
    gateway, budget, _, identity = setup

    budget.set_enabled(False)

    with pytest.raises(BudgetDisabled):
        asyncio.run(
            gateway.structured(
                identity, chat_request()
            )
        )

    assert records(budget, identity) == ()
