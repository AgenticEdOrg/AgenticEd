import hmac
import os

import httpx
from fastapi import FastAPI

from .cleanup_issuer import TrustedCleanupCredentialIssuer
from .deletion_storage_api import (
    SupabaseStorageCleanupAdapter,
)
from .trusted_cleanup_api import (
    create_trusted_cleanup_app,
)


def required_environment(name: str) -> str:
    value = os.getenv(name, "")

    if (
        not value
        or len(value) > 8192
        or any(
            ord(char) < 33 or ord(char) > 126
            for char in value
        )
    ):
        raise RuntimeError(
            "Trusted cleanup configuration unavailable."
        )

    return value


def create_app() -> FastAPI:
    """
    Dedicated trusted cleanup service factory.

    Never load this runtime in the public Studio API
    or the deletion worker process.
    """

    worker_secret = required_environment(
        "STUDIO_CLEANUP_WORKER_SECRET"
    )

    signing_secret = required_environment(
        "STUDIO_CLEANUP_ISSUER_JWT_SECRET"
    )

    required_environment(
        "STUDIO_CLEANUP_ISSUER_DATABASE_URL"
    )

    publishable_key = required_environment(
        "STUDIO_CLEANUP_STORAGE_PUBLISHABLE_KEY"
    )

    storage_target = required_environment(
        "STUDIO_CLEANUP_STORAGE_TARGET"
    )

    if hmac.compare_digest(
        worker_secret,
        signing_secret,
    ):
        raise RuntimeError(
            "Cleanup authentication secrets must be distinct."
        )

    if storage_target not in (
        "local_gateway",
        "isolated_replay",
    ):
        raise RuntimeError(
            "Unsupported cleanup storage target."
        )

    issuer = TrustedCleanupCredentialIssuer()

    adapter = SupabaseStorageCleanupAdapter(
        publishable_key=publishable_key,
        credential_provider=issuer,
        transport_factory=lambda: httpx.HTTPTransport(
            retries=0,
            trust_env=False,
        ),
        storage_target=storage_target,
    )

    return create_trusted_cleanup_app(
        adapter,
        worker_secret,
    )
