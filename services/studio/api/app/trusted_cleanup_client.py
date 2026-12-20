import os
from typing import Callable
from uuid import UUID

import httpx

from .deletion_storage import (
    PRIVATE_BUCKET,
    StorageCleanupContext,
    StorageCleanupError,
    validate_storage_objects,
)


CLEANUP_SERVICE_URL = "http://127.0.0.1:8010"
CLEANUP_ENDPOINT = "/internal/v1/storage/delete"


class TrustedCleanupClient:
    """
    Restricted worker-side deletion client.

    This client must never receive the issuer signing
    secret, a cleanup JWT or service-role credentials.
    """

    def __init__(
        self,
        transport_factory: Callable[
            [], httpx.BaseTransport
        ],
    ):
        secret = os.getenv(
            "STUDIO_CLEANUP_WORKER_SECRET", ""
        )

        if (
            not 32 <= len(secret) <= 256
            or any(
                ord(char) < 33 or ord(char) > 126
                for char in secret
            )
        ):
            raise StorageCleanupError(
                "Cleanup client configuration unavailable."
            )

        self._worker_secret = secret
        self._transport_factory = transport_factory

    def remove_objects(
        self,
        context: StorageCleanupContext,
        bucket_id: str,
        object_names: tuple[str, ...],
    ) -> None:
        if (
            not isinstance(context, StorageCleanupContext)
            or not all(
                isinstance(value, UUID)
                for value in (
                    context.job_id,
                    context.workspace_id,
                    context.lease_token,
                )
            )
        ):
            raise StorageCleanupError(
                "Invalid cleanup context."
            )

        if bucket_id != PRIVATE_BUCKET:
            raise StorageCleanupError(
                "Unexpected storage bucket."
            )

        try:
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
        except UnicodeError:
            raise StorageCleanupError(
                "Invalid storage object name."
            ) from None

        if not names:
            return

        payload = {
            "job_id": str(context.job_id),
            "workspace_id": str(context.workspace_id),
            "lease_token": str(context.lease_token),
            "bucket_id": PRIVATE_BUCKET,
            "object_names": list(names),
        }

        try:
            with httpx.Client(
                base_url=CLEANUP_SERVICE_URL,
                timeout=httpx.Timeout(
                    20.0,
                    connect=5.0,
                ),
                follow_redirects=False,
                trust_env=False,
                transport=self._transport_factory(),
            ) as client:
                with client.stream(
                    "POST",
                    CLEANUP_ENDPOINT,
                    headers={
                        "Authorization": (
                            f"Bearer {self._worker_secret}"
                        ),
                    },
                    json=payload,
                ) as response:
                    if response.status_code != 204:
                        raise StorageCleanupError(
                            "Trusted cleanup request rejected."
                        )

                    for chunk in response.iter_bytes():
                        if chunk:
                            raise StorageCleanupError(
                                "Unexpected cleanup response."
                            )

        except httpx.HTTPError:
            raise StorageCleanupError(
                "Trusted cleanup service unavailable."
            ) from None
