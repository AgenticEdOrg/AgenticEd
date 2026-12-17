import asyncio
from uuid import uuid4

import pytest

from app.ai_gateway import (
    GatewayIdentity,
    MockAIGateway,
)
from app.provider_contracts import (
    ChatMessage,
    ChatRequest,
    ProviderMode,
    ProviderRejected,
    ProviderTimeout,
    ProviderUnavailable,
    ProviderInvalidResponse,
)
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


@pytest.fixture
def setup():
    policy = BudgetPolicy(
        enabled=True,
        daily_workspace_limit=1000,
        monthly_workspace_limit=5000,
        daily_global_limit=10000,
        monthly_global_limit=50000,
        workspace_concurrency_limit=10,
        global_concurrency_limit=100,
        workspace_requests_per_minute=100,
    )

    budget = InMemoryBudgetEngine(policy)
    credentials = InMemoryCredentialManager()
    gateway = MockAIGateway(budget, credentials)

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    return gateway, budget, credentials, identity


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


def create_credential(credentials, identity):
    return credentials.create(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        "mock",
        "mock-test-gateway-credential",
    )


def records(budget, identity):
    return budget.list_workspace(
        identity.workspace_id
    )


def execute(gateway, identity, request, session=None):
    return asyncio.run(
        gateway.complete(identity, request, session)
    )


def test_managed_execution(setup):
    gateway, budget, _, identity = setup

    response = execute(
        gateway, identity, make_request()
    )

    assert response.mode == ProviderMode.MANAGED
    assert response.evidence_type == "mock"

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.RECONCILED
    assert reservation.request.maximum_cost_microusd == 203
    assert reservation.actual_cost_microusd == 19


def test_byok_execution(setup):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)

    response = execute(
        gateway,
        identity,
        make_request(mode=ProviderMode.BYOK),
        session.session_id,
    )

    assert response.mode == ProviderMode.BYOK

    reservation, = records(budget, identity)

    assert reservation.request.mode == ProviderMode.BYOK
    assert reservation.status == ReservationStatus.RECONCILED


def test_byok_missing_credential_no_fallback(setup):
    gateway, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            make_request(mode=ProviderMode.BYOK),
        )

    assert records(budget, identity) == ()


def test_managed_rejects_credential(setup):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            make_request(),
            session.session_id,
        )

    assert records(budget, identity) == ()


def test_revoked_credential(setup):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)

    credentials.revoke(
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        session.session_id,
    )

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            identity,
            make_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "field",
    ["workspace_id", "user_id", "auth_session_id"],
)
def test_credential_identity_isolation(setup, field):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)

    values = {
        "workspace_id": identity.workspace_id,
        "user_id": identity.user_id,
        "auth_session_id": identity.auth_session_id,
    }

    values[field] = uuid4()
    incorrect = GatewayIdentity(**values)

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            incorrect,
            make_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, incorrect) == ()


def test_expired_credential(setup, monkeypatch):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)

    monkeypatch.setattr(
        credentials,
        "_now",
        lambda: session.expires_at,
    )

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            identity,
            make_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "changes",
    [
        {"provider_id": "unknown"},
        {"model_id": "unknown"},
        {"max_output_tokens": 1025},
    ],
)
def test_invalid_model_request(setup, changes):
    gateway, budget, _, identity = setup

    with pytest.raises(ProviderRejected):
        execute(
            gateway,
            identity,
            make_request(**changes),
        )

    assert records(budget, identity) == ()


def test_input_limit(setup):
    gateway, budget, _, identity = setup

    request = make_request(
        messages=(
            ChatMessage(
                role="user",
                content="word " * 8193,
            ),
        )
    )

    with pytest.raises(ProviderRejected):
        execute(gateway, identity, request)

    assert records(budget, identity) == ()


@pytest.mark.parametrize(
    "failure",
    ["disabled", "unavailable", "budget"],
)
def test_budget_failure_prevents_execution(
    setup, monkeypatch, failure
):
    gateway, budget, _, identity = setup

    calls = []

    async def provider(request):
        calls.append(request)
        raise AssertionError("Provider must not execute.")

    monkeypatch.setattr(
        gateway._provider, "complete", provider
    )

    request = make_request()

    if failure == "disabled":
        budget.set_enabled(False)
        expected = BudgetDisabled

    elif failure == "unavailable":
        budget.set_available(False)
        expected = BudgetStoreUnavailable

    else:
        request = make_request(max_output_tokens=1000)
        expected = BudgetExceeded

    with pytest.raises(expected):
        execute(gateway, identity, request)

    assert calls == []


def test_duplicate_request_no_second_execution(
    setup, monkeypatch
):
    gateway, budget, _, identity = setup

    request = make_request()

    execute(gateway, identity, request)

    calls = []

    async def provider(request):
        calls.append(request)
        raise AssertionError("Duplicate execution.")

    monkeypatch.setattr(
        gateway._provider, "complete", provider
    )

    with pytest.raises(DuplicateRequest):
        execute(gateway, identity, request)

    assert calls == []
    assert len(records(budget, identity)) == 1


def test_timeout_retains_budget(setup, monkeypatch):
    gateway, budget, _, identity = setup

    async def slow_provider(request):
        await asyncio.sleep(60)

    monkeypatch.setattr(
        gateway._provider, "complete", slow_provider
    )

    monkeypatch.setattr(
        gateway, "TIMEOUT_SECONDS", 0.01
    )

    with pytest.raises(ProviderTimeout):
        execute(gateway, identity, make_request())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN
    assert reservation.actual_cost_microusd is None


def test_cancellation_retains_budget(setup, monkeypatch):
    gateway, budget, _, identity = setup

    async def scenario():
        started = asyncio.Event()

        async def slow_provider(request):
            started.set()
            await asyncio.sleep(60)

        monkeypatch.setattr(
            gateway._provider, "complete", slow_provider
        )

        task = asyncio.create_task(
            gateway.complete(identity, make_request())
        )

        await asyncio.wait_for(started.wait(), timeout=2)

        task.cancel()

        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


@pytest.mark.parametrize(
    "field,value",
    [
        ("request_id", uuid4()),
        ("provider_id", "other"),
        ("model_id", "other"),
        ("mode", ProviderMode.BYOK),
        ("evidence_type", "provider"),
    ],
)
def test_mismatched_provider_response(
    setup, monkeypatch, field, value
):
    gateway, budget, _, identity = setup

    original = gateway._provider.complete

    async def invalid_provider(request):
        response = await original(request)

        return response.model_copy(
            update={field: value}
        )

    monkeypatch.setattr(
        gateway._provider, "complete", invalid_provider
    )

    with pytest.raises(ProviderInvalidResponse):
        execute(gateway, identity, make_request())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_malformed_provider_response(setup, monkeypatch):
    gateway, budget, _, identity = setup

    async def invalid_provider(request):
        return {"unexpected": "response"}

    monkeypatch.setattr(
        gateway._provider, "complete", invalid_provider
    )

    with pytest.raises(ProviderInvalidResponse):
        execute(gateway, identity, make_request())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_invalid_usage(setup, monkeypatch):
    gateway, budget, _, identity = setup

    original = gateway._provider.complete

    async def invalid_provider(request):
        response = await original(request)

        usage = response.usage.model_copy(
            update={"output_tokens": 101}
        )

        return response.model_copy(
            update={"usage": usage}
        )

    monkeypatch.setattr(
        gateway._provider, "complete", invalid_provider
    )

    with pytest.raises(ProviderInvalidResponse):
        execute(gateway, identity, make_request())

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_provider_error_redaction(setup, monkeypatch):
    gateway, budget, _, identity = setup

    private_value = "PRIVATE_SYNTHETIC_PROVIDER_ERROR"

    async def failing_provider(request):
        raise RuntimeError(private_value)

    monkeypatch.setattr(
        gateway._provider, "complete", failing_provider
    )

    with pytest.raises(ProviderUnavailable) as error:
        execute(gateway, identity, make_request())

    assert private_value not in str(error.value)

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.UNCERTAIN


def test_store_failure_during_execution(setup, monkeypatch):
    gateway, budget, _, identity = setup

    original = gateway._provider.complete

    async def provider(request):
        response = await original(request)
        budget.set_available(False)
        return response

    monkeypatch.setattr(
        gateway._provider, "complete", provider
    )

    with pytest.raises(BudgetStoreUnavailable):
        execute(gateway, identity, make_request())

    budget.set_available(True)

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.DISPATCHED


def test_kill_switch_before_dispatch(setup, monkeypatch):
    gateway, budget, _, identity = setup

    original = budget.reserve
    calls = []

    def reserve_then_disable(request):
        result = original(request)
        budget.set_enabled(False)
        return result

    async def provider(request):
        calls.append(request)
        raise AssertionError("Provider must not execute.")

    monkeypatch.setattr(
        budget, "reserve", reserve_then_disable
    )

    monkeypatch.setattr(
        gateway._provider, "complete", provider
    )

    with pytest.raises(BudgetDisabled):
        execute(gateway, identity, make_request())

    assert calls == []

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.RELEASED


def test_revocation_before_dispatch(setup, monkeypatch):
    gateway, budget, credentials, identity = setup

    session = create_credential(credentials, identity)
    original = budget.reserve
    calls = []

    def reserve_then_revoke(request):
        result = original(request)

        credentials.revoke(
            identity.workspace_id,
            identity.user_id,
            identity.auth_session_id,
            session.session_id,
        )

        return result

    async def provider(request):
        calls.append(request)
        raise AssertionError("Provider must not execute.")

    monkeypatch.setattr(
        budget, "reserve", reserve_then_revoke
    )

    monkeypatch.setattr(
        gateway._provider, "complete", provider
    )

    with pytest.raises(CredentialUnavailable):
        execute(
            gateway,
            identity,
            make_request(mode=ProviderMode.BYOK),
            session.session_id,
        )

    assert calls == []

    reservation, = records(budget, identity)

    assert reservation.status == ReservationStatus.RELEASED


def test_workspace_usage_isolation(setup):
    gateway, budget, _, identity = setup

    other = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    first = make_request()
    second = make_request()

    execute(gateway, identity, first)
    execute(gateway, other, second)

    first_record, = records(budget, identity)
    second_record, = records(budget, other)

    assert first_record.request.request_id == first.request_id
    assert second_record.request.request_id == second.request_id
