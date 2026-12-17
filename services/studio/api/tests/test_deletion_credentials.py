from datetime import datetime, timedelta, timezone
from dataclasses import FrozenInstanceError

import pytest

from app.deletion_credentials import (
    StorageCleanupCredential,
    StorageCredentialError,
    validate_storage_credential,
)


def future_expiry():
    return datetime.now(timezone.utc) + timedelta(minutes=1)


def test_valid_credential():
    credential = StorageCleanupCredential(
        access_token="synthetic-test-token",
        expires_at=future_expiry(),
    )

    assert validate_storage_credential(credential) is None


@pytest.mark.parametrize(
    "token",
    [
        "",
        None,
        123,
        "token with spaces",
        "token\nvalue",
        "token\rvalue",
        "token\tvalue",
        "token\x00value",
        "token\x7fvalue",
        "token\u00e9",
        "a" * 8193,
    ],
)
def test_invalid_token_rejected(token):
    credential = StorageCleanupCredential(
        access_token=token,
        expires_at=future_expiry(),
    )

    with pytest.raises(StorageCredentialError):
        validate_storage_credential(credential)


def test_expired_credential_rejected():
    credential = StorageCleanupCredential(
        access_token="synthetic-test-token",
        expires_at=datetime.now(timezone.utc)
        - timedelta(seconds=1),
    )

    with pytest.raises(StorageCredentialError):
        validate_storage_credential(credential)


@pytest.mark.parametrize(
    "expiry",
    [
        None,
        "invalid",
        datetime(2030, 1, 1),
    ],
)
def test_invalid_expiration_rejected(expiry):
    credential = StorageCleanupCredential(
        access_token="synthetic-test-token",
        expires_at=expiry,
    )

    with pytest.raises(StorageCredentialError):
        validate_storage_credential(credential)


def test_invalid_credential_object():
    with pytest.raises(StorageCredentialError):
        validate_storage_credential(None)


def test_token_hidden_from_repr():
    credential = StorageCleanupCredential(
        access_token="synthetic-secret-token",
        expires_at=future_expiry(),
    )

    assert "synthetic-secret-token" not in repr(credential)
    assert "access_token" not in repr(credential)


def test_credential_is_immutable():
    credential = StorageCleanupCredential(
        access_token="synthetic-test-token",
        expires_at=future_expiry(),
    )

    with pytest.raises(FrozenInstanceError):
        credential.access_token = "replacement"


def test_error_does_not_expose_token():
    token = "synthetic secret token"

    credential = StorageCleanupCredential(
        access_token=token,
        expires_at=future_expiry(),
    )

    with pytest.raises(StorageCredentialError) as error:
        validate_storage_credential(credential)

    assert token not in str(error.value)
