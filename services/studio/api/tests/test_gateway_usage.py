from dataclasses import asdict
from uuid import uuid4

import pytest

from app.ai_gateway import GatewayIdentity
from app.budget_contracts import (
    BudgetPolicy,
    BudgetRequest,
    BudgetStoreUnavailable,
)
from app.budget_engine import InMemoryBudgetEngine
from app.gateway_usage import GatewayUsageService
from app.provider_contracts import (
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

    identity = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    return budget, GatewayUsageService(budget), identity


def reserve(budget, identity, mode, cost=100):
    return budget.reserve(
        BudgetRequest(
            workspace_id=identity.workspace_id,
            request_id=uuid4(),
            mode=mode,
            maximum_cost_microusd=cost,
            price_version="mock-v1",
        )
    )


def reconcile(budget, identity, mode, cost):
    reservation = reserve(
        budget, identity, mode
    )

    budget.dispatch(
        identity.workspace_id,
        reservation.reservation_id,
    )

    budget.reconcile(
        identity.workspace_id,
        reservation.reservation_id,
        cost,
    )


def test_empty_usage(setup):
    _, service, identity = setup

    usage = service.get_usage(identity)

    for mode in (usage.managed, usage.byok):
        assert mode.total_requests == 0
        assert mode.estimated_total_microusd == 0


def test_separate_modes(setup):
    budget, service, identity = setup

    reconcile(
        budget, identity, ProviderMode.MANAGED, 19
    )

    reconcile(
        budget, identity, ProviderMode.BYOK, 5
    )

    usage = service.get_usage(identity)

    assert usage.managed.total_requests == 1
    assert usage.byok.total_requests == 1

    assert usage.managed.reconciled_cost_microusd == 19
    assert usage.byok.reconciled_cost_microusd == 5


@pytest.mark.parametrize(
    "mode",
    [ProviderMode.MANAGED, ProviderMode.BYOK],
)
def test_pending_reservation(setup, mode):
    budget, service, identity = setup

    reserve(budget, identity, mode, 100)

    usage = service.get_usage(identity)

    selected = getattr(usage, mode.value)

    assert selected.pending_requests == 1
    assert selected.outstanding_cost_microusd == 100
    assert selected.reconciled_cost_microusd == 0


def test_dispatched_reservation(setup):
    budget, service, identity = setup

    reservation = reserve(
        budget, identity, ProviderMode.MANAGED
    )

    budget.dispatch(
        identity.workspace_id,
        reservation.reservation_id,
    )

    usage = service.get_usage(identity).managed

    assert usage.pending_requests == 1
    assert usage.outstanding_cost_microusd == 100


def test_uncertain_reservation(setup):
    budget, service, identity = setup

    reservation = reserve(
        budget, identity, ProviderMode.MANAGED
    )

    budget.dispatch(
        identity.workspace_id,
        reservation.reservation_id,
    )

    budget.mark_uncertain(
        identity.workspace_id,
        reservation.reservation_id,
    )

    usage = service.get_usage(identity).managed

    assert usage.uncertain_requests == 1
    assert usage.pending_requests == 0
    assert usage.outstanding_cost_microusd == 100


def test_released_reservation(setup):
    budget, service, identity = setup

    reservation = reserve(
        budget, identity, ProviderMode.MANAGED
    )

    budget.release(
        identity.workspace_id,
        reservation.reservation_id,
    )

    usage = service.get_usage(identity).managed

    assert usage.released_requests == 1
    assert usage.estimated_total_microusd == 0


def test_reconciliation_removes_outstanding_cost(setup):
    budget, service, identity = setup

    reconcile(
        budget, identity, ProviderMode.MANAGED, 19
    )

    usage = service.get_usage(identity).managed

    assert usage.completed_requests == 1
    assert usage.outstanding_cost_microusd == 0
    assert usage.estimated_total_microusd == 19


def test_combined_usage(setup):
    budget, service, identity = setup

    reconcile(
        budget, identity, ProviderMode.MANAGED, 19
    )

    reserve(
        budget, identity, ProviderMode.MANAGED, 100
    )

    usage = service.get_usage(identity).managed

    assert usage.total_requests == 2
    assert usage.completed_requests == 1
    assert usage.pending_requests == 1
    assert usage.estimated_total_microusd == 119


def test_workspace_isolation(setup):
    budget, service, identity = setup

    other = GatewayIdentity(
        workspace_id=uuid4(),
        user_id=uuid4(),
        auth_session_id=uuid4(),
    )

    reconcile(
        budget, identity, ProviderMode.MANAGED, 19
    )

    reconcile(
        budget, other, ProviderMode.MANAGED, 50
    )

    assert (
        service.get_usage(identity)
        .managed.reconciled_cost_microusd == 19
    )

    assert (
        service.get_usage(other)
        .managed.reconciled_cost_microusd == 50
    )


def test_usage_contains_no_private_identifiers(setup):
    budget, service, identity = setup

    reservation = reserve(
        budget, identity, ProviderMode.MANAGED
    )

    result = repr(
        asdict(service.get_usage(identity))
    )

    for identifier in (
        identity.workspace_id,
        identity.user_id,
        identity.auth_session_id,
        reservation.reservation_id,
        reservation.request.request_id,
    ):
        assert str(identifier) not in result


def test_mock_labels(setup):
    _, service, identity = setup

    usage = service.get_usage(identity)

    assert usage.evidence_type == "mock"
    assert usage.durable is False

    for mode in (usage.managed, usage.byok):
        assert mode.cost_source == "synthetic"
        assert mode.evidence_type == "mock"


def test_invalid_identity(setup):
    _, service, _ = setup

    with pytest.raises(ProviderRejected):
        service.get_usage("invalid")


def test_unavailable_store(setup):
    budget, service, identity = setup

    budget.set_available(False)

    with pytest.raises(BudgetStoreUnavailable):
        service.get_usage(identity)
