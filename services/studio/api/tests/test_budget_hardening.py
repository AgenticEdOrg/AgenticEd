from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.budget_contracts import (
    BudgetPolicy,
    BudgetRequest,
    BudgetExceeded,
    BudgetDisabled,
    BudgetStoreUnavailable,
    DuplicateRequest,
    RateLimitExceeded,
    ConcurrencyLimitExceeded,
    ReservationConflict,
)
from app.budget_engine import InMemoryBudgetEngine
from app.provider_contracts import ProviderMode


def policy(**changes):
    values = {
        "enabled": True,
        "daily_workspace_limit": 100,
        "monthly_workspace_limit": 200,
        "daily_global_limit": 1000,
        "monthly_global_limit": 2000,
        "workspace_concurrency_limit": 10,
        "global_concurrency_limit": 100,
        "workspace_requests_per_minute": 100,
    }

    values.update(changes)
    return BudgetPolicy(**values)


def request(workspace, cost=100, mode=ProviderMode.MANAGED):
    return BudgetRequest(
        workspace_id=workspace,
        request_id=uuid4(),
        mode=mode,
        maximum_cost_microusd=cost,
        price_version="mock-v1",
    )


def settle(engine, reservation, cost):
    workspace = reservation.request.workspace_id
    identifier = reservation.reservation_id

    engine.dispatch(workspace, identifier)
    return engine.reconcile(workspace, identifier, cost)


def test_managed_and_byok_independent():
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    engine.reserve(request(workspace))

    engine.reserve(
        request(workspace, mode=ProviderMode.BYOK)
    )

    with pytest.raises(BudgetExceeded):
        engine.reserve(request(workspace, 1))

    with pytest.raises(BudgetExceeded):
        engine.reserve(
            request(workspace, 1, ProviderMode.BYOK)
        )


def test_custom_byok_limit():
    engine = InMemoryBudgetEngine(
        policy(byok_daily_workspace_limit=50)
    )

    workspace = uuid4()

    with pytest.raises(BudgetExceeded):
        engine.reserve(
            request(workspace, 51, ProviderMode.BYOK)
        )

    engine.reserve(
        request(workspace, 50, ProviderMode.BYOK)
    )

    engine.reserve(request(workspace, 100))


def test_independent_global_limits():
    engine = InMemoryBudgetEngine(
        policy(daily_global_limit=100)
    )

    engine.reserve(request(uuid4()))

    engine.reserve(
        request(uuid4(), mode=ProviderMode.BYOK)
    )

    with pytest.raises(BudgetExceeded):
        engine.reserve(request(uuid4(), 1))


@pytest.mark.parametrize(
    "changes",
    [
        {"byok_daily_workspace_limit": 201},
        {"byok_daily_global_limit": 2001},
        {"byok_daily_global_limit": 50},
        {"byok_monthly_global_limit": 150},
        {"max_reservations": 0},
        {"global_requests_per_minute": 0},
    ],
)
def test_invalid_policy(changes):
    with pytest.raises(ValidationError):
        policy(**changes)


def test_shared_global_rate_limit():
    engine = InMemoryBudgetEngine(
        policy(global_requests_per_minute=2)
    )

    engine.reserve(request(uuid4(), 1))

    engine.reserve(
        request(uuid4(), 1, ProviderMode.BYOK)
    )

    with pytest.raises(RateLimitExceeded):
        engine.reserve(request(uuid4(), 1))


def test_shared_concurrency():
    engine = InMemoryBudgetEngine(
        policy(workspace_concurrency_limit=1)
    )

    workspace = uuid4()
    engine.reserve(request(workspace, 1))

    with pytest.raises(ConcurrencyLimitExceeded):
        engine.reserve(
            request(workspace, 1, ProviderMode.BYOK)
        )


def test_capacity_fails_closed():
    engine = InMemoryBudgetEngine(
        policy(max_reservations=1)
    )

    workspace = uuid4()
    first = request(workspace, 1)

    reservation = engine.reserve(first)

    settle(engine, reservation, 1)

    with pytest.raises(BudgetStoreUnavailable):
        engine.reserve(request(workspace, 1))

    with pytest.raises(DuplicateRequest):
        engine.reserve(first)

    assert len(engine.list_workspace(workspace)) == 1


def test_daily_rollover(monkeypatch):
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    clock = [datetime(
        2026, 12, 17, 23, 59, tzinfo=timezone.utc
    )]

    monkeypatch.setattr(engine, "_now", lambda: clock[0])

    first = engine.reserve(request(workspace))
    settle(engine, first, 100)

    clock[0] += timedelta(minutes=2)

    second = engine.reserve(request(workspace))
    settle(engine, second, 100)

    clock[0] += timedelta(days=1)

    with pytest.raises(BudgetExceeded):
        engine.reserve(request(workspace, 1))


def test_monthly_rollover(monkeypatch):
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    clock = [datetime(
        2026, 12, 30, 12, tzinfo=timezone.utc
    )]

    monkeypatch.setattr(engine, "_now", lambda: clock[0])

    settle(
        engine, engine.reserve(request(workspace)), 100
    )

    clock[0] += timedelta(days=1)

    settle(
        engine, engine.reserve(request(workspace)), 100
    )

    clock[0] += timedelta(days=1)

    engine.reserve(request(workspace))


@pytest.mark.parametrize("day", [17, 31])
def test_late_reconciliation_retains_charge(
    monkeypatch, day
):
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    clock = [datetime(
        2026, 12, day, 23, 59, tzinfo=timezone.utc
    )]

    monkeypatch.setattr(engine, "_now", lambda: clock[0])

    first = engine.reserve(request(workspace))

    engine.dispatch(workspace, first.reservation_id)

    clock[0] += timedelta(minutes=2)

    with pytest.raises(BudgetExceeded):
        engine.reserve(request(workspace, 1))

    updated = engine.reconcile(
        workspace, first.reservation_id, 80
    )

    assert updated.reconciled_at == clock[0]

    with pytest.raises(BudgetExceeded):
        engine.reserve(request(workspace, 21))

    engine.reserve(request(workspace, 20))


def test_expired_reservation_cannot_dispatch(monkeypatch):
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    clock = [datetime(
        2026, 12, 17, 23, 59, tzinfo=timezone.utc
    )]

    monkeypatch.setattr(engine, "_now", lambda: clock[0])

    first = engine.reserve(request(workspace))

    clock[0] += timedelta(minutes=2)

    with pytest.raises(ReservationConflict):
        engine.dispatch(workspace, first.reservation_id)

    engine.release(workspace, first.reservation_id)

    engine.reserve(request(workspace))


def test_overrun_cannot_be_silently_reenabled():
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    reservation = engine.reserve(request(workspace, 10))

    settle(engine, reservation, 11)

    with pytest.raises(BudgetDisabled):
        engine.set_enabled(True)

    with pytest.raises(BudgetDisabled):
        engine.reserve(request(workspace, 1))


def test_duplicate_across_funding_modes():
    engine = InMemoryBudgetEngine(policy())
    workspace = uuid4()

    first = request(workspace, 10)
    engine.reserve(first)

    duplicate = first.model_copy(
        update={"mode": ProviderMode.BYOK}
    )

    with pytest.raises(DuplicateRequest):
        engine.reserve(duplicate)
