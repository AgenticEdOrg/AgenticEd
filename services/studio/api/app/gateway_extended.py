import asyncio
from dataclasses import dataclass
from uuid import UUID

from .ai_gateway import GatewayIdentity, MockAIGateway
from .gateway_capabilities import create_gateway_registry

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

from .provider_extended import (
    EmbeddingRequest,
    EmbeddingResponse,
    MockEmbeddingProvider,
    StructuredAnalysis,
    create_mock_structured_analysis,
)

from .budget_contracts import BudgetRequest, BudgetError


@dataclass(frozen=True, slots=True)
class StructuredGatewayResult:
    response: ChatResponse
    analysis: StructuredAnalysis


class ExtendedMockGateway(MockAIGateway):
    """Offline extended capabilities with budget enforcement."""

    def __init__(self, budget, credentials):
        super().__init__(budget, credentials)
        self._registry = create_gateway_registry()
        self._embedding_provider = MockEmbeddingProvider()

    async def structured(
        self,
        identity: GatewayIdentity,
        request: ChatRequest,
        credential_session_id: UUID | None = None,
    ) -> StructuredGatewayResult:

        response = await self.complete(
            identity,
            request,
            credential_session_id,
        )

        return StructuredGatewayResult(
            response=response,
            analysis=create_mock_structured_analysis(),
        )

    @staticmethod
    def _validate_embedding_response(
        request,
        response,
        expected_input,
    ):
        if not isinstance(response, EmbeddingResponse):
            raise ProviderInvalidResponse(
                "Invalid embedding response."
            )

        try:
            response = EmbeddingResponse.model_validate(
                response.model_dump(warnings=False)
            )
        except Exception:
            raise ProviderInvalidResponse(
                "Invalid embedding response schema."
            ) from None

        if (
            response.request_id != request.request_id
            or response.provider_id != request.provider_id
            or response.model_id != request.model_id
            or response.mode != request.mode
            or len(response.vectors) != len(request.inputs)
            or response.usage.input_tokens != expected_input
        ):
            raise ProviderInvalidResponse(
                "Embedding response mismatch."
            )

        return response

    async def embed(
        self,
        identity: GatewayIdentity,
        request: EmbeddingRequest,
        credential_session_id: UUID | None = None,
    ) -> EmbeddingResponse:

        if not isinstance(identity, GatewayIdentity):
            raise ProviderRejected("Invalid identity.")

        if not isinstance(request, EmbeddingRequest):
            raise ProviderRejected("Invalid embedding request.")

        try:
            request = EmbeddingRequest.model_validate(
                request.model_dump(warnings=False)
            )
        except Exception:
            raise ProviderRejected(
                "Invalid embedding request schema."
            ) from None

        model = self._registry.resolve(
            request.provider_id,
            request.model_id,
            request.mode,
            ProviderCapability.EMBEDDINGS,
        )

        input_tokens = sum(
            len(value.split())
            for value in request.inputs
        )

        if input_tokens > model.max_input_tokens:
            raise ProviderRejected(
                "Embedding token limit exceeded."
            )

        self._validate_credential(
            identity,
            request,
            credential_session_id,
        )

        maximum_cost = (
            input_tokens * self.INPUT_TOKEN_COST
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
                self._embedding_provider.embed(request),
                timeout=self.TIMEOUT_SECONDS,
            )

            response = self._validate_embedding_response(
                request,
                response,
                input_tokens,
            )

            actual_cost = (
                response.usage.input_tokens
                * self.INPUT_TOKEN_COST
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
                "Embedding request timed out."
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
                "Embedding execution failed."
            ) from None
