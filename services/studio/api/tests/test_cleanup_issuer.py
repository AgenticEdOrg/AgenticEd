import base64
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest

from app import cleanup_issuer
from app.cleanup_issuer import TrustedCleanupCredentialIssuer
from app.deletion_credentials import StorageCredentialError
from app.deletion_storage import StorageCleanupContext


TEST_SECRET = "synthetic-unit-test-signing-key-only-123456"


@pytest.fixture
def context():
    return StorageCleanupContext(
        job_id=uuid4(),
        workspace_id=uuid4(),
        lease_token=uuid4(),
    )


@pytest.fixture
def issuer(monkeypatch):
    monkeypatch.setenv(
        "STUDIO_CLEANUP_ISSUER_JWT_SECRET",
        TEST_SECRET,
    )
    return TrustedCleanupCredentialIssuer()


def decode_segment(segment):
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def allow_lease(monkeypatch, seconds):
    expiration = (
        datetime.now(timezone.utc)
        + timedelta(seconds=seconds)
    )

    monkeypatch.setattr(
        cleanup_issuer,
        "validate_cleanup_lease",
        lambda *args: expiration,
    )

    return expiration


def test_valid_signature(issuer, context, monkeypatch):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)
    header, payload, signature = credential.access_token.split(".")

    expected = hmac.new(
        TEST_SECRET.encode(),
        f"{header}.{payload}".encode("ascii"),
        hashlib.sha256,
    ).digest()

    assert hmac.compare_digest(
        decode_segment(signature),
        expected,
    )


def test_fixed_header(issuer, context, monkeypatch):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)
    header = credential.access_token.split(".")[0]

    assert json.loads(decode_segment(header)) == {
        "alg": "HS256",
        "typ": "JWT",
    }


def test_exact_token_claims(issuer, context, monkeypatch):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)
    payload = json.loads(
        decode_segment(credential.access_token.split(".")[1])
    )

    assert set(payload) == {
        "iss",
        "role",
        "iat",
        "exp",
        "cleanup_job_id",
        "cleanup_lease_token",
    }

    assert payload["iss"] == "supabase"
    assert payload["role"] == "studio_storage_cleanup"
    assert payload["cleanup_job_id"] == str(context.job_id)
    assert payload["cleanup_lease_token"] == str(context.lease_token)


def test_maximum_token_lifetime(issuer, context, monkeypatch):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)
    payload = json.loads(
        decode_segment(credential.access_token.split(".")[1])
    )

    assert payload["exp"] - payload["iat"] == 60


def test_expiration_capped_by_lease(
    issuer, context, monkeypatch
):
    expiration = allow_lease(monkeypatch, 35)

    credential = issuer.get_credential(context)

    assert credential.expires_at.timestamp() <= (
        int(expiration.timestamp()) - 5
    )


def test_expiration_matches_token(
    issuer, context, monkeypatch
):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)
    payload = json.loads(
        decode_segment(credential.access_token.split(".")[1])
    )

    assert credential.expires_at.timestamp() == payload["exp"]


@pytest.mark.parametrize("seconds", [-60, 0, 5, 10])
def test_insufficient_lease_rejected(
    issuer, context, monkeypatch, seconds
):
    allow_lease(monkeypatch, seconds)

    with pytest.raises(StorageCredentialError):
        issuer.get_credential(context)


def test_database_denial_propagates(
    issuer, context, monkeypatch
):
    def deny(*args):
        raise StorageCredentialError(
            "Cleanup authorization unavailable."
        )

    monkeypatch.setattr(
        cleanup_issuer,
        "validate_cleanup_lease",
        deny,
    )

    with pytest.raises(StorageCredentialError):
        issuer.get_credential(context)


def test_all_context_identifiers_validated(
    issuer, context, monkeypatch
):
    calls = []

    def validate(job_id, workspace_id, lease_token):
        calls.append((job_id, workspace_id, lease_token))

        return (
            datetime.now(timezone.utc)
            + timedelta(minutes=5)
        )

    monkeypatch.setattr(
        cleanup_issuer,
        "validate_cleanup_lease",
        validate,
    )

    issuer.get_credential(context)

    assert calls == [
        (
            context.job_id,
            context.workspace_id,
            context.lease_token,
        )
    ]


@pytest.mark.parametrize("invalid", [None, {}, "invalid", 123])
def test_invalid_context_rejected(issuer, invalid):
    with pytest.raises(StorageCredentialError):
        issuer.get_credential(invalid)


def test_naive_expiration_rejected(
    issuer, context, monkeypatch
):
    monkeypatch.setattr(
        cleanup_issuer,
        "validate_cleanup_lease",
        lambda *args: datetime.now() + timedelta(minutes=5),
    )

    with pytest.raises(StorageCredentialError):
        issuer.get_credential(context)


@pytest.mark.parametrize(
    "secret",
    [
        "",
        "short",
        "x" * 31,
        "x" * 4097,
        "x" * 32 + "\n",
        "x" * 32 + " ",
    ],
)
def test_invalid_signing_secret_rejected(monkeypatch, secret):
    monkeypatch.setenv(
        "STUDIO_CLEANUP_ISSUER_JWT_SECRET",
        secret,
    )

    with pytest.raises(StorageCredentialError):
        TrustedCleanupCredentialIssuer()


def test_missing_signing_secret_rejected(monkeypatch):
    monkeypatch.delenv(
        "STUDIO_CLEANUP_ISSUER_JWT_SECRET",
        raising=False,
    )

    with pytest.raises(StorageCredentialError):
        TrustedCleanupCredentialIssuer()


def test_token_hidden_from_repr(
    issuer, context, monkeypatch
):
    allow_lease(monkeypatch, 300)

    credential = issuer.get_credential(context)

    assert credential.access_token not in repr(credential)
    assert TEST_SECRET not in repr(issuer)
