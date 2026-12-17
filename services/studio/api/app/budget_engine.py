from datetime import datetime, timedelta, timezone
from threading import RLock
from uuid import UUID, uuid4

from .budget_contracts import (
    BudgetPolicy,
    BudgetRequest,
    BudgetReservation,
    ReservationStatus,
    BudgetDisabled,
    BudgetExceeded,
    RateLimitExceeded,
    ConcurrencyLimitExceeded,
    BudgetStoreUnavailable,
    DuplicateRequest,
    ReservationConflict,
)


class InMemoryBudgetEngine:
    """Single-process budget engine for mock testing only."""

    def __init__(self, policy: BudgetPolicy):
        self._policy = BudgetPolicy.model_validate(
            policy.model_dump()
        )
        self._overrun_latched = False
        self._lock = RLock()
        self._reservations = {}
        self._requests = {}
        self._available = True
        self._enabled = self._policy.enabled

    def set_available(self, available: bool):
        with self._lock:
            self._available = available

    def set_enabled(self, enabled: bool):
        with self._lock:
            if enabled and self._overrun_latched:
                raise BudgetDisabled(
                    "Budget overrun requires operator review."
                )

            self._enabled = enabled

    @staticmethod
    def _now():
        return datetime.now(timezone.utc)

    def _require_available(self):
        if not self._available:
            raise BudgetStoreUnavailable(
                "Budget enforcement unavailable."
            )

    def _require_enabled(self):
        self._require_available()

        if not self._enabled:
            raise BudgetDisabled("AI execution disabled.")

    @staticmethod
    def _charge(reservation):
        if reservation.status == ReservationStatus.RELEASED:
            return 0

        if reservation.status == ReservationStatus.RECONCILED:
            return reservation.actual_cost_microusd

        return reservation.request.maximum_cost_microusd

    @staticmethod
    def _active(reservation):
        return reservation.status in (
            ReservationStatus.RESERVED,
            ReservationStatus.DISPATCHED,
            ReservationStatus.UNCERTAIN,
        )

    def reserve(
        self,
        request: BudgetRequest,
    ) -> BudgetReservation:

        with self._lock:
            self._require_enabled()

            request = BudgetRequest.model_validate(
                request.model_dump()
            )

            key = (
                request.workspace_id,
                request.request_id,
            )

            if key in self._requests:
                raise DuplicateRequest(
                    "Request already registered."
                )

            if (
                len(self._reservations)
                >= self._policy.max_reservations
            ):
                raise BudgetStoreUnavailable(
                    "Mock budget store capacity reached."
                )

            now = self._now()

            day_start = now.replace(
                hour=0, minute=0, second=0, microsecond=0
            )

            month_start = day_start.replace(day=1)

            reservations = tuple(
                self._reservations.values()
            )

            workspace = tuple(
                r for r in reservations
                if r.request.workspace_id
                == request.workspace_id
            )

            global_recent = sum(
                r.created_at >= now - timedelta(minutes=1)
                for r in reservations
            )

            if (
                global_recent
                >= self._policy.global_requests_per_minute
            ):
                raise RateLimitExceeded(
                    "Global request rate exceeded."
                )

            recent_requests = sum(
                r.created_at >= now - timedelta(minutes=1)
                for r in workspace
            )

            if (
                recent_requests
                >= self._policy.workspace_requests_per_minute
            ):
                raise RateLimitExceeded(
                    "Workspace request rate exceeded."
                )

            if (
                sum(self._active(r) for r in workspace)
                >= self._policy.workspace_concurrency_limit
            ):
                raise ConcurrencyLimitExceeded(
                    "Workspace concurrency exceeded."
                )

            if (
                sum(self._active(r) for r in reservations)
                >= self._policy.global_concurrency_limit
            ):
                raise ConcurrencyLimitExceeded(
                    "Global concurrency exceeded."
                )

            funding_records = tuple(
                r for r in reservations
                if r.request.mode == request.mode
            )

            funding_workspace = tuple(
                r for r in workspace
                if r.request.mode == request.mode
            )

            dw, mw, dg, mg = self._policy.funding_limits(
                request.mode
            )

            checks = (
                (funding_workspace, day_start, dw),
                (funding_workspace, month_start, mw),
                (funding_records, day_start, dg),
                (funding_records, month_start, mg),
            )

            for records, start, limit in checks:
                used = sum(
                    self._charge(r)
                    for r in records
                    if (
                        r.created_at >= start
                        or self._active(r)
                        or (
                            r.reconciled_at is not None
                            and r.reconciled_at >= start
                        )
                    )
                )

                if (
                    used + request.maximum_cost_microusd
                    > limit
                ):
                    raise BudgetExceeded(
                        "AI budget limit exceeded."
                    )

            reservation = BudgetReservation(
                reservation_id=uuid4(),
                request=request,
                status=ReservationStatus.RESERVED,
                created_at=now,
            )

            self._reservations[
                reservation.reservation_id
            ] = reservation

            self._requests[key] = reservation.reservation_id

            return reservation

    def _get(self, workspace_id, reservation_id):
        reservation = self._reservations.get(reservation_id)

        if (
            reservation is None
            or reservation.request.workspace_id != workspace_id
        ):
            raise ReservationConflict(
                "Reservation unavailable."
            )

        return reservation

    def _transition(
        self,
        reservation,
        status,
        actual_cost=None,
        usage=None,
    ):
        values = reservation.model_dump()

        values.update(
            status=status,
            actual_cost_microusd=actual_cost,
            usage=usage,
            reconciled_at=(
                self._now()
                if status == ReservationStatus.RECONCILED
                else None
            ),
        )

        updated = BudgetReservation.model_validate(values)

        self._reservations[
            updated.reservation_id
        ] = updated

        return updated

    def dispatch(
        self,
        workspace_id: UUID,
        reservation_id: UUID,
    ):
        with self._lock:
            self._require_enabled()

            reservation = self._get(
                workspace_id, reservation_id
            )

            if reservation.status != ReservationStatus.RESERVED:
                raise ReservationConflict(
                    "Reservation cannot be dispatched."
                )

            now = self._now()

            if reservation.created_at.date() != now.date():
                raise ReservationConflict(
                    "Reservation period expired."
                )

            return self._transition(
                reservation,
                ReservationStatus.DISPATCHED,
            )

    def release(
        self,
        workspace_id: UUID,
        reservation_id: UUID,
    ):
        with self._lock:
            self._require_available()

            reservation = self._get(
                workspace_id, reservation_id
            )

            if reservation.status != ReservationStatus.RESERVED:
                raise ReservationConflict(
                    "Reservation cannot be released."
                )

            return self._transition(
                reservation,
                ReservationStatus.RELEASED,
            )

    def mark_uncertain(
        self,
        workspace_id: UUID,
        reservation_id: UUID,
    ):
        with self._lock:
            self._require_available()

            reservation = self._get(
                workspace_id, reservation_id
            )

            if reservation.status != ReservationStatus.DISPATCHED:
                raise ReservationConflict(
                    "Invalid uncertain transition."
                )

            return self._transition(
                reservation,
                ReservationStatus.UNCERTAIN,
            )

    def reconcile(
        self,
        workspace_id: UUID,
        reservation_id: UUID,
        actual_cost_microusd: int,
        usage=None,
    ):
        with self._lock:
            self._require_available()

            reservation = self._get(
                workspace_id, reservation_id
            )

            if reservation.status not in (
                ReservationStatus.DISPATCHED,
                ReservationStatus.UNCERTAIN,
            ):
                raise ReservationConflict(
                    "Reservation cannot be reconciled."
                )

            if (
                type(actual_cost_microusd) is not int
                or not 0 <= actual_cost_microusd <= 10**15
            ):
                raise ReservationConflict(
                    "Invalid actual cost."
                )

            updated = self._transition(
                reservation,
                ReservationStatus.RECONCILED,
                actual_cost_microusd,
                usage,
            )

            if (
                actual_cost_microusd
                > reservation.request.maximum_cost_microusd
            ):
                self._enabled = False
                self._overrun_latched = True

            return updated

    def list_workspace(
        self,
        workspace_id: UUID,
    ) -> tuple[BudgetReservation, ...]:

        with self._lock:
            self._require_available()

            return tuple(
                r for r in self._reservations.values()
                if r.request.workspace_id == workspace_id
            )
