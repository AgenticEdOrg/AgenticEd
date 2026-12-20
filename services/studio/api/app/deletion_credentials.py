from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Protocol

from .deletion_storage import StorageCleanupContext


class StorageCredentialError(RuntimeError):
    pass


@dataclass(frozen=True)
class StorageCleanupCredential:
    access_token: str = field(repr=False)
    expires_at: datetime


class StorageCredentialProvider(Protocol):
    def get_credential(
        self,
        context: StorageCleanupContext,
    ) -> StorageCleanupCredential:
        ...


def validate_storage_credential(
    credential: StorageCleanupCredential,
) -> None:
    if not isinstance(
        credential, StorageCleanupCredential
    ):
        raise StorageCredentialError(
            "Invalid storage credential."
        )

    token = credential.access_token

    if (
        not isinstance(token, str)
        or not token
        or len(token) > 8192
        or any(
            ord(ch) < 33 or ord(ch) > 126
            for ch in token
        )
    ):
        raise StorageCredentialError(
            "Invalid storage credential."
        )

    expires_at = credential.expires_at

    if (
        not isinstance(expires_at, datetime)
        or expires_at.tzinfo is None
        or expires_at.utcoffset() is None
    ):
        raise StorageCredentialError(
            "Invalid credential expiration."
        )

    if expires_at <= datetime.now(timezone.utc):
        raise StorageCredentialError(
            "Storage credential expired."
        )