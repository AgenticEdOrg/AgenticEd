import base64
import hashlib
import hmac
import json
import os
from datetime import datetime, timezone
from uuid import UUID

from .cleanup_issuer_database import validate_cleanup_lease
from .deletion_credentials import (
    StorageCleanupCredential,
    StorageCredentialError,
    validate_storage_credential,
)
from .deletion_storage import StorageCleanupContext


MAX_TOKEN_LIFETIME_SECONDS = 60
LEASE_SAFETY_MARGIN_SECONDS = 5
MIN_TOKEN_LIFETIME_SECONDS = 10


def _base64url(value: bytes) -> str:
    return (
        base64.urlsafe_b64encode(value)
        .rstrip(b"=")
        .decode("ascii")
    )


def _encode_json(value: dict) -> str:
    return _base64url(
        json.dumps(
            value,
            separators=(",", ":"),
            sort_keys=True,
        ).encode("utf-8")
    )


class TrustedCleanupCredentialIssuer:
    """
    Trusted-process-only cleanup credential issuer.

    Never instantiate this class inside the deletion worker
    or the public Studio API process.
    """

    def __init__(self):
        secret = os.getenv(
            "STUDIO_CLEANUP_ISSUER_JWT_SECRET", ""
        )

        if (
            len(secret.encode("utf-8")) < 32
            or len(secret.encode("utf-8")) > 4096
            or any(
                ord(char) < 33 or ord(char) > 126
                for char in secret
            )
        ):
            raise StorageCredentialError(
                "Issuer signing configuration unavailable."
            )

        self._signing_key = secret.encode("utf-8")

    def get_credential(
        self,
        context: StorageCleanupContext,
    ) -> StorageCleanupCredential:
        if not isinstance(context, StorageCleanupContext):
            raise StorageCredentialError(
                "Invalid cleanup context."
            )

        if not all(
            isinstance(value, UUID)
            for value in (
                context.job_id,
                context.workspace_id,
                context.lease_token,
            )
        ):
            raise StorageCredentialError(
                "Invalid cleanup context."
            )

        lease_expiration = validate_cleanup_lease(
            context.job_id,
            context.workspace_id,
            context.lease_token,
        )

        if (
            not isinstance(lease_expiration, datetime)
            or lease_expiration.tzinfo is None
            or lease_expiration.utcoffset() is None
        ):
            raise StorageCredentialError(
                "Invalid cleanup lease expiration."
            )

        now = int(datetime.now(timezone.utc).timestamp())

        expires = min(
            now + MAX_TOKEN_LIFETIME_SECONDS,
            int(lease_expiration.timestamp())
            - LEASE_SAFETY_MARGIN_SECONDS,
        )

        if expires - now < MIN_TOKEN_LIFETIME_SECONDS:
            raise StorageCredentialError(
                "Insufficient cleanup lease lifetime."
            )

        header = {
            "alg": "HS256",
            "typ": "JWT",
        }

        payload = {
            "iss": "supabase",
            "role": "studio_storage_cleanup",
            "iat": now,
            "exp": expires,
            "cleanup_job_id": str(context.job_id),
            "cleanup_lease_token": str(context.lease_token),
        }

        signing_input = (
            f"{_encode_json(header)}."
            f"{_encode_json(payload)}"
        )

        signature = hmac.new(
            self._signing_key,
            signing_input.encode("ascii"),
            hashlib.sha256,
        ).digest()

        credential = StorageCleanupCredential(
            access_token=(
                f"{signing_input}.{_base64url(signature)}"
            ),
            expires_at=datetime.fromtimestamp(
                expires,
                tz=timezone.utc,
            ),
        )

        validate_storage_credential(credential)

        return credential
