import asyncio
from dataclasses import dataclass
from uuid import UUID

from .provider_contracts import (
    ChatRequest,
    ChatResponse,
    ProviderMode,
    ProviderCapability,
    ProviderRejected,
    ProviderTimeout,
    ProviderUnavailable,
    ProviderInvalidResponse,
)
from .mock_provider import (
    MockChatProvider,
    create_mock_registry,
)
from .budget_contracts import (
    BudgetRequest,
    BudgetError,
)
from .budget_engine import InMemoryBudgetEngine
from .credential_sessions import (
    InMemoryCredentialManager,
)


@dataclass(frozen=True, slots=True)
class GatewayIdentity:
    workspace_id: UUID
    user_id: UUID
    auth_session_id: UUID

    def __post_init__(self):
        if not all(
            isinstance(value, UUID)
            for value in (
                self.workspace_id,
                self.user_id,
                self.auth_session_id,
            )
        ):
            raise ProviderRejected("Invalid identity.")


class MockAIGateway:
    """Shared AI gateway for offline mock execution only."""

    PRICE_VERSION = "mock-v1"

    # Synthetic prices, not real provider pricing.
    INPUT_TOKEN_COST = 1
    OUTPUT_TOKEN_COST = 2

    TIMEOUT_SECONDS = 10

    def __init__(
        self,
        budget: InMemoryBudgetEngine,
        credentials: InMemoryCredentialManager,
    ):
        self._budget = budget
        self._credentials = credentials
        self._registry = create_mock_registry()
        self._provider = MockChatProvider()

    @staticmethod
    def _estimate_input(request):
        return sum(
            len(message.content.split())
            for message in request.messages
        )

    def _validate_credential(
        self,
        identity,
        request,
        credential_session_id,
    ):
        if request.mode == ProviderMode.MANAGED:
            if credential_session_id is not None:
                raise ProviderRejected(
                    "Unexpected credential session."
                )

            return

        if request.mode != ProviderMode.BYOK:
            raise ProviderRejected(
                "Unsupported execution mode."
            )

        if credential_session_id is None:
            raise ProviderRejected(
                "Credential session required."
            )

        # Validate session without retaining or logging the secret.
        self._credentials.resolve(
            identity.workspace_id,
            identity.user_id,
            identity.auth_session_id,
            credential_session_id,
            request.provider_id,
        )

    def _validate_response(
        self,
        request,
        response,
        expected_input,
    ):
        if not isinstance(response, ChatResponse):
            raise ProviderInvalidResponse(
                "Invalid provider response."
            )

        try:
            response = ChatResponse.model_validate(
                response.model_dump(warnings=False)
            )
        except Exception:
            raise ProviderInvalidResponse(
                "Invalid provider response schema."
            ) from None

        if (
            response.request_id != request.request_id
            or response.provider_id != request.provider_id
            or response.model_id != request.model_id
            or response.mode != request.mode
            or response.evidence_type != "mock"
            or response.usage.source != "estimated"
        ):
            raise ProviderInvalidResponse(
                "Provider response mismatch."
            )

        if (
            response.usage.input_tokens != expected_input
            or response.usage.output_tokens
            > request.max_output_tokens
            or response.usage.output_tokens
            != len(response.text.split())
        ):
            raise ProviderInvalidResponse(
                "Invalid provider usage."
            )

        if response.usage.output_tokens < 1:
            raise ProviderInvalidResponse(
                "Empty provider output."
            )

        if (
            response.finish_reason == "length"
            and response.usage.output_tokens
            != request.max_output_tokens
        ):
            raise ProviderInvalidResponse(
                "Invalid provider finish reason."
            )

        return response

    def _retain_uncertain(self, workspace_id, reservation_id):
        try:
            self._budget.mark_uncertain(
                workspace_id,
                reservation_id,
            )
        except BudgetError:
            # Preserve the dispatched reservation.
            # Do not release potentially consumed budget.
            pass

    async def complete(
        self,
        identity: GatewayIdentity,
        request: ChatRequest,
        credential_session_id: UUID | None = None,
    ) -> ChatResponse:

        if not isinstance(identity, GatewayIdentity):
            raise ProviderRejected("Invalid identity.")

        if not isinstance(request, ChatRequest):
            raise ProviderRejected("Invalid request.")

        model = self._registry.resolve(
            request.provider_id,
            request.model_id,
            request.mode,
            ProviderCapability.CHAT,
        )

        input_tokens = self._estimate_input(request)

        if input_tokens > model.max_input_tokens:
            raise ProviderRejected("Input limit exceeded.")

        if request.max_output_tokens > model.max_output_tokens:
            raise ProviderRejected("Output limit exceeded.")

        self._validate_credential(
            identity,
            request,
            credential_session_id,
        )

        maximum_cost = (
            input_tokens * self.INPUT_TOKEN_COST
            + request.max_output_tokens
            * self.OUTPUT_TOKEN_COST
        )

        reservation = self._budget.reserve(
            BudgetRequest(
                workspace_id=identity.workspace_id,
                request_id=request.request_id,
                mode=request.mode,
                maximum_cost_microusd=maximum_cost,
                price_version=self.PRICE_VERSION,
            )
        )

        workspace_id = identity.workspace_id
        reservation_id = reservation.reservation_id

        try:
            # Recheck credentials immediately before dispatch.
            self._validate_credential(
                identity,
                request,
                credential_session_id,
            )

            self._budget.dispatch(
                workspace_id,
                reservation_id,
            )

        except BaseException:
            try:
                self._budget.release(
                    workspace_id,
                    reservation_id,
                )
            except BudgetError:
                pass

            raise

        try:
            response = await asyncio.wait_for(
                self._provider.complete(request),
                timeout=self.TIMEOUT_SECONDS,
            )

            response = self._validate_response(
                request,
                response,
                input_tokens,
            )

            actual_cost = (
                response.usage.input_tokens
                * self.INPUT_TOKEN_COST
                + response.usage.output_tokens
                * self.OUTPUT_TOKEN_COST
            )

            self._budget.reconcile(
                workspace_id,
                reservation_id,
                actual_cost,
                usage=response.usage,
            )

            return response

        except TimeoutError:
            self._retain_uncertain(
                workspace_id,
                reservation_id,
            )

            raise ProviderTimeout(
                "Provider request timed out."
            ) from None

        except asyncio.CancelledError:
            self._retain_uncertain(
                workspace_id,
                reservation_id,
            )

            raise

        except (ProviderInvalidResponse, BudgetError):
            self._retain_uncertain(
                workspace_id,
                reservation_id,
            )

            raise

        except Exception:
            self._retain_uncertain(
                workspace_id,
                reservation_id,
            )

            raise ProviderUnavailable(
                "Provider execution failed."
            ) from None
