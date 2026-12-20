from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.provider_contracts import ProviderMode

from app.budget_contracts import (
    BudgetPolicy,
    BudgetRequest,
    ReservationStatus,
    BudgetDisabled,
    BudgetExceeded,
    RateLimitExceeded,
    ConcurrencyLimitExceeded,
    BudgetStoreUnavailable,
    DuplicateRequest,
    ReservationConflict,
)

from app.budget_engine import InMemoryBudgetEngine


def make_policy(**changes):
    values = {
        "enabled": True,
        "daily_workspace_limit": 1000,
        "monthly_workspace_limit": 5000,
        "daily_global_limit": 10000,
        "monthly_global_limit": 50000,
        "workspace_concurrency_limit": 10,
        "global_concurrency_limit": 100,
        "workspace_requests_per_minute": 100,
    }

    values.update(changes)
    return BudgetPolicy(**values)


def make_request(workspace=None, cost=100, **changes):
    values = {
        "workspace_id": workspace or uuid4(),
        "request_id": uuid4(),
        "mode": ProviderMode.MANAGED,
        "maximum_cost_microusd": cost,
        "price_version": "mock-v1",
    }

    values.update(changes)
    return BudgetRequest(**values)


def test_reservation_created():
    engine = InMemoryBudgetEngine(make_policy())
    request = make_request()

    result = engine.reserve(request)

    assert result.request == request
    assert result.status == ReservationStatus.RESERVED
    assert result.actual_cost_microusd is None


def test_exact_budget_boundary():
    engine = InMemoryBudgetEngine(make_policy())
    workspace = uuid4()

    engine.reserve(make_request(workspace, 1000))

    with pytest.raises(BudgetExceeded):
        engine.reserve(make_request(workspace, 1))


def test_request_exceeds_budget():
    engine = InMemoryBudgetEngine(make_policy())

    with pytest.raises(BudgetExceeded):
        engine.reserve(make_request(cost=1001))


def test_duplicate_request():
    engine = InMemoryBudgetEngine(make_policy())
    request = make_request()

    engine.reserve(request)

    with pytest.raises(DuplicateRequest):
        engine.reserve(request)


def test_duplicate_changed_cost():
    engine = InMemoryBudgetEngine(make_policy())
    request = make_request()

    engine.reserve(request)

    changed = make_request(
        request.workspace_id,
        200,
        request_id=request.request_id,
    )

    with pytest.raises(DuplicateRequest):
        engine.reserve(changed)


def test_same_request_id_different_workspaces():
    engine = InMemoryBudgetEngine(make_policy())
    request_id = uuid4()

    first = engine.reserve(
        make_request(request_id=request_id)
    )

    second = engine.reserve(
        make_request(request_id=request_id)
    )

    assert first.reservation_id != second.reservation_id


def test_workspace_isolation():
    engine = InMemoryBudgetEngine(make_policy())

    first = engine.reserve(make_request())
    second = engine.reserve(make_request())

    assert engine.list_workspace(
        first.request.workspace_id
    ) == (first,)

    assert engine.list_workspace(
        second.request.workspace_id
    ) == (second,)


@pytest.mark.parametrize(
    "operation",
    ["dispatch", "release", "mark_uncertain", "reconcile"],
)
def test_cross_workspace_transition(operation):
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    args = [uuid4(), reservation.reservation_id]

    if operation == "reconcile":
        args.append(50)

    with pytest.raises(ReservationConflict):
        getattr(engine, operation)(*args)


def test_dispatch_and_reconcile():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request(cost=1000))

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    dispatched = engine.dispatch(workspace, rid)

    assert dispatched.status == ReservationStatus.DISPATCHED

    result = engine.reconcile(workspace, rid, 200)

    assert result.status == ReservationStatus.RECONCILED
    assert result.actual_cost_microusd == 200

    engine.reserve(make_request(workspace, 800))

    with pytest.raises(BudgetExceeded):
        engine.reserve(make_request(workspace, 1))


def test_release_restores_budget():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request(cost=1000))

    workspace = reservation.request.workspace_id

    result = engine.release(
        workspace,
        reservation.reservation_id,
    )

    assert result.status == ReservationStatus.RELEASED

    engine.reserve(make_request(workspace, 1000))


def test_released_request_cannot_be_reused():
    engine = InMemoryBudgetEngine(make_policy())
    request = make_request()

    reservation = engine.reserve(request)

    engine.release(
        request.workspace_id,
        reservation.reservation_id,
    )

    with pytest.raises(DuplicateRequest):
        engine.reserve(request)


def test_dispatched_reservation_cannot_be_released():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)

    with pytest.raises(ReservationConflict):
        engine.release(workspace, rid)


def test_uncertain_charge_retains_budget():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request(cost=1000))

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)
    result = engine.mark_uncertain(workspace, rid)

    assert result.status == ReservationStatus.UNCERTAIN

    with pytest.raises(BudgetExceeded):
        engine.reserve(make_request(workspace, 1))

    engine.reconcile(workspace, rid, 100)

    engine.reserve(make_request(workspace, 900))


def test_duplicate_dispatch():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)

    with pytest.raises(ReservationConflict):
        engine.dispatch(workspace, rid)


def test_duplicate_reconciliation():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)
    engine.reconcile(workspace, rid, 50)

    with pytest.raises(ReservationConflict):
        engine.reconcile(workspace, rid, 50)


def test_workspace_concurrency_limit():
    engine = InMemoryBudgetEngine(
        make_policy(workspace_concurrency_limit=1)
    )

    workspace = uuid4()
    reservation = engine.reserve(make_request(workspace))

    with pytest.raises(ConcurrencyLimitExceeded):
        engine.reserve(make_request(workspace))

    engine.release(workspace, reservation.reservation_id)
    engine.reserve(make_request(workspace))


def test_global_concurrency_limit():
    engine = InMemoryBudgetEngine(
        make_policy(
            workspace_concurrency_limit=1,
            global_concurrency_limit=2,
        )
    )

    engine.reserve(make_request())
    engine.reserve(make_request())

    with pytest.raises(ConcurrencyLimitExceeded):
        engine.reserve(make_request())


def test_global_daily_budget():
    engine = InMemoryBudgetEngine(
        make_policy(daily_global_limit=1000)
    )

    engine.reserve(make_request(cost=600))
    engine.reserve(make_request(cost=400))

    with pytest.raises(BudgetExceeded):
        engine.reserve(make_request(cost=1))


def test_workspace_rate_limit():
    engine = InMemoryBudgetEngine(
        make_policy(workspace_requests_per_minute=2)
    )

    workspace = uuid4()

    for _ in range(2):
        reservation = engine.reserve(
            make_request(workspace)
        )

        engine.release(
            workspace,
            reservation.reservation_id,
        )

    with pytest.raises(RateLimitExceeded):
        engine.reserve(make_request(workspace))


def test_disabled_policy():
    engine = InMemoryBudgetEngine(
        make_policy(enabled=False)
    )

    with pytest.raises(BudgetDisabled):
        engine.reserve(make_request())


def test_kill_switch_blocks_dispatch():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    engine.set_enabled(False)

    with pytest.raises(BudgetDisabled):
        engine.dispatch(
            reservation.request.workspace_id,
            reservation.reservation_id,
        )

    with pytest.raises(BudgetDisabled):
        engine.reserve(make_request())


def test_reconciliation_allowed_when_disabled():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)
    engine.set_enabled(False)

    result = engine.reconcile(workspace, rid, 50)

    assert result.status == ReservationStatus.RECONCILED


def test_cost_overrun_disables_execution():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request(cost=100))

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)

    result = engine.reconcile(workspace, rid, 150)

    assert result.actual_cost_microusd == 150

    with pytest.raises(BudgetDisabled):
        engine.reserve(make_request())


def test_unavailable_budget_store():
    engine = InMemoryBudgetEngine(make_policy())
    engine.set_available(False)

    with pytest.raises(BudgetStoreUnavailable):
        engine.reserve(make_request())


def test_unavailable_store_blocks_dispatch():
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    engine.set_available(False)

    with pytest.raises(BudgetStoreUnavailable):
        engine.dispatch(
            reservation.request.workspace_id,
            reservation.reservation_id,
        )


@pytest.mark.parametrize(
    "cost",
    [-1, True, "100", 10**15 + 1],
)
def test_invalid_actual_cost(cost):
    engine = InMemoryBudgetEngine(make_policy())
    reservation = engine.reserve(make_request())

    workspace = reservation.request.workspace_id
    rid = reservation.reservation_id

    engine.dispatch(workspace, rid)

    with pytest.raises(ReservationConflict):
        engine.reconcile(workspace, rid, cost)


@pytest.mark.parametrize(
    "changes",
    [
        {"daily_workspace_limit": 0},
        {"daily_workspace_limit": 6000},
        {"daily_global_limit": 500},
        {"monthly_global_limit": 1000},
        {"workspace_concurrency_limit": 101},
        {"workspace_requests_per_minute": 0},
        {"enabled": "true"},
    ],
)
def test_invalid_budget_policy(changes):
    with pytest.raises(ValidationError):
        make_policy(**changes)


def test_managed_and_byok_mode_preserved():
    engine = InMemoryBudgetEngine(make_policy())
    workspace = uuid4()

    for mode in (ProviderMode.MANAGED, ProviderMode.BYOK):
        engine.reserve(
            make_request(workspace, mode=mode)
        )

    records = engine.list_workspace(workspace)

    assert {r.request.mode for r in records} == {
        ProviderMode.MANAGED,
        ProviderMode.BYOK,
    }


def test_simultaneous_budget_requests():
    engine = InMemoryBudgetEngine(
        make_policy(
            workspace_concurrency_limit=20,
            global_concurrency_limit=20,
        )
    )

    workspace = uuid4()
    barrier = Barrier(20, timeout=10)

    def attempt():
        barrier.wait()

        try:
            engine.reserve(make_request(workspace, 100))
            return "accepted"
        except BudgetExceeded:
            return "rejected"

    with ThreadPoolExecutor(max_workers=20) as executor:
        results = list(executor.map(
            lambda _: attempt(),
            range(20),
        ))

    assert results.count("accepted") == 10
    assert results.count("rejected") == 10
    assert len(engine.list_workspace(workspace)) == 10


def test_simultaneous_duplicate_requests():
    engine = InMemoryBudgetEngine(make_policy())
    request = make_request()
    barrier = Barrier(10, timeout=10)

    def attempt():
        barrier.wait()

        try:
            engine.reserve(request)
            return "accepted"
        except DuplicateRequest:
            return "duplicate"

    with ThreadPoolExecutor(max_workers=10) as executor:
        results = list(executor.map(
            lambda _: attempt(),
            range(10),
        ))

    assert results.count("accepted") == 1
    assert results.count("duplicate") == 9
    assert len(
        engine.list_workspace(request.workspace_id)
    ) == 1


def test_simultaneous_global_budget_requests():
    engine = InMemoryBudgetEngine(
        make_policy(daily_global_limit=1000)
    )

    barrier = Barrier(20, timeout=10)

    def attempt():
        barrier.wait()

        try:
            engine.reserve(make_request(cost=100))
            return "accepted"
        except BudgetExceeded:
            return "rejected"

    with ThreadPoolExecutor(max_workers=20) as executor:
        results = list(executor.map(
            lambda _: attempt(),
            range(20),
        ))

    assert results.count("accepted") == 10
    assert results.count("rejected") == 10
