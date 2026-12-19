from dataclasses import dataclass

from .ai_gateway import GatewayIdentity
from .budget_engine import InMemoryBudgetEngine
from .budget_contracts import ReservationStatus
from .provider_contracts import ProviderMode, ProviderRejected


@dataclass(frozen=True, slots=True)
class ModeUsage:
    mode: ProviderMode
    total_requests: int
    completed_requests: int
    released_requests: int
    pending_requests: int
    uncertain_requests: int
    reconciled_cost_microusd: int
    outstanding_cost_microusd: int
    estimated_total_microusd: int
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_usage_requests: int = 0
    reported_usage_requests: int = 0
    unknown_usage_requests: int = 0
    cost_source: str = "synthetic"
    evidence_type: str = "mock"


@dataclass(frozen=True, slots=True)
class WorkspaceUsage:
    managed: ModeUsage
    byok: ModeUsage
    evidence_type: str = "mock"
    durable: bool = False


class GatewayUsageService:

    def __init__(self, budget: InMemoryBudgetEngine):
        self._budget = budget

    @staticmethod
    def _summarize(records, mode):
        selected = [
            record for record in records
            if record.request.mode == mode
        ]

        completed = [
            record for record in selected
            if record.status == ReservationStatus.RECONCILED
        ]

        released = [
            record for record in selected
            if record.status == ReservationStatus.RELEASED
        ]

        pending = [
            record for record in selected
            if record.status in (
                ReservationStatus.RESERVED,
                ReservationStatus.DISPATCHED,
            )
        ]

        uncertain = [
            record for record in selected
            if record.status == ReservationStatus.UNCERTAIN
        ]

        reconciled_cost = sum(
            record.actual_cost_microusd
            for record in completed
        )

        outstanding_cost = sum(
            record.request.maximum_cost_microusd
            for record in pending + uncertain
        )

        metered = [
            record.usage
            for record in completed
            if record.usage is not None
        ]

        return ModeUsage(
            input_tokens=sum(
                item.input_tokens for item in metered
            ),
            output_tokens=sum(
                item.output_tokens for item in metered
            ),
            estimated_usage_requests=sum(
                item.source == "estimated"
                for item in metered
            ),
            reported_usage_requests=sum(
                item.source == "reported"
                for item in metered
            ),
            unknown_usage_requests=(
                len(completed) - len(metered)
            ),
            mode=mode,
            total_requests=len(selected),
            completed_requests=len(completed),
            released_requests=len(released),
            pending_requests=len(pending),
            uncertain_requests=len(uncertain),
            reconciled_cost_microusd=reconciled_cost,
            outstanding_cost_microusd=outstanding_cost,
            estimated_total_microusd=(
                reconciled_cost + outstanding_cost
            ),
        )

    def get_usage(
        self,
        identity: GatewayIdentity,
    ) -> WorkspaceUsage:

        if not isinstance(identity, GatewayIdentity):
            raise ProviderRejected("Invalid identity.")

        records = self._budget.list_workspace(
            identity.workspace_id
        )

        return WorkspaceUsage(
            managed=self._summarize(
                records, ProviderMode.MANAGED
            ),
            byok=self._summarize(
                records, ProviderMode.BYOK
            ),
        )
