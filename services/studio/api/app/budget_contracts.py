from datetime import datetime
from enum import Enum
from typing import Annotated
from uuid import UUID

from pydantic import Field, model_validator

from .provider_contracts import (
    Contract,
    ProviderMode,
    ProviderUsage,
)


Money = Annotated[int, Field(ge=0, le=10**15)]
PositiveMoney = Annotated[int, Field(gt=0, le=10**15)]
PositiveCount = Annotated[int, Field(gt=0, le=1_000_000)]


class BudgetPolicy(Contract):
    enabled: bool
    daily_workspace_limit: PositiveMoney
    monthly_workspace_limit: PositiveMoney
    daily_global_limit: PositiveMoney
    monthly_global_limit: PositiveMoney
    workspace_concurrency_limit: PositiveCount
    global_concurrency_limit: PositiveCount
    workspace_requests_per_minute: PositiveCount

    byok_daily_workspace_limit: PositiveMoney | None = None
    byok_monthly_workspace_limit: PositiveMoney | None = None
    byok_daily_global_limit: PositiveMoney | None = None
    byok_monthly_global_limit: PositiveMoney | None = None
    global_requests_per_minute: PositiveCount = 10000
    max_reservations: PositiveCount = 10000

    def funding_limits(self, mode):
        managed = (
            self.daily_workspace_limit,
            self.monthly_workspace_limit,
            self.daily_global_limit,
            self.monthly_global_limit,
        )

        if mode == ProviderMode.MANAGED:
            return managed

        if mode != ProviderMode.BYOK:
            raise ValueError("Unsupported funding mode.")

        byok = (
            self.byok_daily_workspace_limit,
            self.byok_monthly_workspace_limit,
            self.byok_daily_global_limit,
            self.byok_monthly_global_limit,
        )

        return tuple(
            default if value is None else value
            for value, default in zip(byok, managed)
        )

    @model_validator(mode="after")
    def validate_limits(self):
        dw, mw, dg, mg = self.funding_limits(
            ProviderMode.BYOK
        )

        if dw > mw or dg > mg or dw > dg or mw > mg:
            raise ValueError("Invalid BYOK budget limits.")

        if self.daily_workspace_limit > self.monthly_workspace_limit:
            raise ValueError("Invalid workspace budget limits.")

        if self.daily_global_limit > self.monthly_global_limit:
            raise ValueError("Invalid global budget limits.")

        if self.daily_workspace_limit > self.daily_global_limit:
            raise ValueError("Workspace limit exceeds global limit.")

        if self.monthly_workspace_limit > self.monthly_global_limit:
            raise ValueError("Workspace limit exceeds global limit.")

        if (
            self.workspace_concurrency_limit
            > self.global_concurrency_limit
        ):
            raise ValueError("Invalid concurrency limits.")

        return self


class ReservationStatus(str, Enum):
    RESERVED = "reserved"
    DISPATCHED = "dispatched"
    RECONCILED = "reconciled"
    RELEASED = "released"
    UNCERTAIN = "uncertain"


class BudgetRequest(Contract):
    workspace_id: UUID
    request_id: UUID
    mode: ProviderMode
    maximum_cost_microusd: Money
    price_version: Annotated[str, Field(min_length=1, max_length=100)]


class BudgetReservation(Contract):
    reservation_id: UUID
    request: BudgetRequest
    status: ReservationStatus
    created_at: datetime
    actual_cost_microusd: Money | None = None
    reconciled_at: datetime | None = None
    usage: ProviderUsage | None = None

    @model_validator(mode="after")
    def validate_reservation(self):
        if (
            self.created_at.tzinfo is None
            or self.created_at.utcoffset() is None
        ):
            raise ValueError("Timezone-aware timestamp required.")

        if self.status == ReservationStatus.RECONCILED:
            if self.actual_cost_microusd is None:
                raise ValueError("Actual cost is required.")

        elif self.actual_cost_microusd is not None:
            raise ValueError("Unexpected actual cost.")

        if (
            self.usage is not None
            and self.status != ReservationStatus.RECONCILED
        ):
            raise ValueError("Unexpected usage record.")

        if self.reconciled_at is not None:
            if (
                self.reconciled_at.tzinfo is None
                or self.reconciled_at.utcoffset() is None
                or self.reconciled_at < self.created_at
                or self.status != ReservationStatus.RECONCILED
            ):
                raise ValueError("Invalid reconciliation timestamp.")

        return self


class BudgetError(RuntimeError):
    pass


class BudgetDisabled(BudgetError):
    pass


class BudgetExceeded(BudgetError):
    pass


class RateLimitExceeded(BudgetError):
    pass


class ConcurrencyLimitExceeded(BudgetError):
    pass


class BudgetStoreUnavailable(BudgetError):
    pass


class DuplicateRequest(BudgetError):
    pass


class ReservationConflict(BudgetError):
    pass
