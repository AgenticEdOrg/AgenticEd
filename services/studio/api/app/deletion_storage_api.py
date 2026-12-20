from typing import Callable

import httpx

from .deletion_credentials import (
    StorageCredentialError,
    StorageCredentialProvider,
    validate_storage_credential,
)
from .deletion_storage import (
    PRIVATE_BUCKET,
    StorageCleanupContext,
    StorageCleanupError,
    validate_storage_objects,
)


class SupabaseStorageCleanupAdapter:
    def __init__(
        self,
        publishable_key: str,
        credential_provider: StorageCredentialProvider,
        transport_factory: Callable[[], httpx.BaseTransport],
    ):
        if not publishable_key.strip():
            raise StorageCleanupError(
                "Storage API configuration unavailable."
            )

        self._publishable_key = publishable_key
        self._credential_provider = credential_provider
        self._transport_factory = transport_factory

    def remove_objects(
        self,
        context: StorageCleanupContext,
        bucket_id: str,
        object_names: tuple[str, ...],
    ) -> None:
        if bucket_id != PRIVATE_BUCKET:
            raise StorageCleanupError(
                "Unexpected storage bucket."
            )

        names = validate_storage_objects(
            context.workspace_id,
            [
                {
                    "bucket_id": bucket_id,
                    "object_name": name,
                }
                for name in object_names
            ],
        )

        if not names:
            return

        try:
            credential = (
                self._credential_provider.get_credential(
                    context
                )
            )

            validate_storage_credential(credential)

            with httpx.Client(
                base_url="http://127.0.0.1:54321",
                timeout=10.0,
                follow_redirects=False,
                trust_env=False,
                transport=self._transport_factory(),
            ) as client:
                response = client.request(
                    "DELETE",
                    f"/storage/v1/object/{PRIVATE_BUCKET}",
                    headers={
                        "apikey": self._publishable_key,
                        "Authorization": (
                            f"Bearer {credential.access_token}"
                        ),
                    },
                    json={"prefixes": list(names)},
                )

        except StorageCredentialError:
            raise StorageCleanupError(
                "Storage authorization unavailable."
            ) from None

        except httpx.RequestError:
            raise StorageCleanupError(
                "Storage API request failed."
            ) from None

        if response.status_code != 200:
            raise StorageCleanupError(
                "Storage API deletion rejected."
            )

        try:
            result = response.json()
        except ValueError:
            raise StorageCleanupError(
                "Invalid storage API response."
            ) from None

        if not isinstance(result, list):
            raise StorageCleanupError(
                "Invalid storage API response."
            )

        if any(
            not isinstance(item, dict)
            or not isinstance(item.get("name"), str)
            for item in result
        ):
            raise StorageCleanupError(
                "Invalid storage API response."
            )

        returned_names = [
            item["name"] for item in result
        ]

        if (
            len(returned_names) != len(names)
            or set(returned_names) != set(names)
        ):
            raise StorageCleanupError(
                "Storage deletion response incomplete."
            )
