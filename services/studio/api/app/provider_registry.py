from .provider_contracts import (
    ProviderModel,
    ProviderMode,
    ProviderCapability,
    ProviderRejected,
)


class ProviderRegistry:

    def __init__(self, models: tuple[ProviderModel, ...]):
        self._models = {}

        for model in models:
            key = (model.provider_id, model.model_id)

            if key in self._models:
                raise ValueError("Duplicate provider model.")

            self._models[key] = model

    def list_models(self) -> tuple[ProviderModel, ...]:
        return tuple(self._models.values())

    def resolve(
        self,
        provider_id: str,
        model_id: str,
        mode: ProviderMode,
        capability: ProviderCapability,
    ) -> ProviderModel:

        model = self._models.get((provider_id, model_id))

        if model is None:
            raise ProviderRejected("Unsupported provider model.")

        if mode not in model.modes:
            raise ProviderRejected("Unsupported provider mode.")

        if capability not in model.capabilities:
            raise ProviderRejected("Unsupported model capability.")

        return model
