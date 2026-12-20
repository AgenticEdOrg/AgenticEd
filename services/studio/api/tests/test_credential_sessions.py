from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest

from app.credential_sessions import (
    InMemoryCredentialManager,
    CredentialRejected,
    CredentialUnavailable,
    CredentialCapacityExceeded,
)


SECRET = "mock-test-synthetic-credential"


@pytest.fixture
def manager():
    return InMemoryCredentialManager()


@pytest.fixture
def identity():
    return uuid4(), uuid4(), uuid4()


def create_session(manager, identity, **changes):
    values = {
        "provider_id": "mock",
        "secret": SECRET,
        "ttl_seconds": 900,
    }

    values.update(changes)

    return manager.create(*identity, **values)


def resolve_session(manager, identity, session):
    return manager.resolve(
        *identity,
        session.session_id,
        "mock",
    )


def test_create_session(manager, identity):
    session = create_session(manager, identity)

    assert session.workspace_id == identity[0]
    assert session.user_id == identity[1]
    assert session.auth_session_id == identity[2]
    assert session.provider_id == "mock"
    assert session.expires_at > session.created_at


def test_resolve_session(manager, identity):
    session = create_session(manager, identity)

    assert resolve_session(
        manager, identity, session
    ) == SECRET


def test_unique_session_ids(manager, identity):
    first = create_session(manager, identity)
    second = create_session(manager, identity)

    assert first.session_id != second.session_id


def test_secret_not_in_session_metadata(manager, identity):
    session = create_session(manager, identity)

    assert SECRET not in repr(session)
    assert not hasattr(session, "secret")


def test_secret_not_in_record_repr(manager, identity):
    session = create_session(manager, identity)
    record = manager._records[session.session_id]

    assert SECRET not in repr(record)


@pytest.mark.parametrize("index", [0, 1, 2])
def test_identity_isolation(manager, identity, index):
    session = create_session(manager, identity)

    incorrect = list(identity)
    incorrect[index] = uuid4()

    with pytest.raises(CredentialUnavailable):
        resolve_session(manager, incorrect, session)


@pytest.mark.parametrize("index", [0, 1, 2])
def test_cross_identity_revocation(manager, identity, index):
    session = create_session(manager, identity)

    incorrect = list(identity)
    incorrect[index] = uuid4()

    with pytest.raises(CredentialUnavailable):
        manager.revoke(
            *incorrect,
            session.session_id,
        )

    assert resolve_session(
        manager, identity, session
    ) == SECRET


def test_wrong_provider(manager, identity):
    session = create_session(manager, identity)

    with pytest.raises(CredentialUnavailable):
        manager.resolve(
            *identity,
            session.session_id,
            "unknown",
        )


def test_unknown_session(manager, identity):
    with pytest.raises(CredentialUnavailable):
        manager.resolve(
            *identity,
            uuid4(),
            "mock",
        )


def test_revocation(manager, identity):
    session = create_session(manager, identity)

    manager.revoke(
        *identity,
        session.session_id,
    )

    with pytest.raises(CredentialUnavailable):
        resolve_session(manager, identity, session)


def test_duplicate_revocation(manager, identity):
    session = create_session(manager, identity)

    manager.revoke(
        *identity,
        session.session_id,
    )

    with pytest.raises(CredentialUnavailable):
        manager.revoke(
            *identity,
            session.session_id,
        )


def test_expiration(manager, identity, monkeypatch):
    start = datetime.now(timezone.utc)

    monkeypatch.setattr(
        manager, "_now", lambda: start
    )

    session = create_session(
        manager,
        identity,
        ttl_seconds=10,
    )

    monkeypatch.setattr(
        manager,
        "_now",
        lambda: start + timedelta(seconds=9),
    )

    assert resolve_session(
        manager, identity, session
    ) == SECRET

    monkeypatch.setattr(
        manager,
        "_now",
        lambda: start + timedelta(seconds=10),
    )

    with pytest.raises(CredentialUnavailable):
        resolve_session(manager, identity, session)

    assert session.session_id not in manager._records


@pytest.mark.parametrize(
    "secret",
    [
        "",
        "ordinary-credential",
        "mock-test-with space",
        "mock-test-with\nnewline",
        "mock-test-with\ttab",
        "mock-test-\x00",
        "mock-test-\u00e9",
        "mock-test-" + "x" * 4096,
        None,
        123,
    ],
)
def test_invalid_credentials(manager, identity, secret):
    with pytest.raises(CredentialRejected) as error:
        create_session(
            manager,
            identity,
            secret=secret,
        )

    if isinstance(secret, str) and secret:
        assert secret not in str(error.value)


@pytest.mark.parametrize(
    "provider",
    ["openai", "nvidia", "unknown", "", None],
)
def test_unsupported_provider(manager, identity, provider):
    with pytest.raises(CredentialRejected):
        create_session(
            manager,
            identity,
            provider_id=provider,
        )


@pytest.mark.parametrize(
    "ttl",
    [0, -1, 3601, True, "900", None],
)
def test_invalid_ttl(manager, identity, ttl):
    with pytest.raises(CredentialRejected):
        create_session(
            manager,
            identity,
            ttl_seconds=ttl,
        )


@pytest.mark.parametrize("ttl", [1, 3600])
def test_valid_ttl_boundaries(manager, identity, ttl):
    session = create_session(
        manager,
        identity,
        ttl_seconds=ttl,
    )

    assert (
        session.expires_at - session.created_at
    ).total_seconds() == ttl


@pytest.mark.parametrize("index", [0, 1, 2])
def test_invalid_identity(manager, identity, index):
    incorrect = list(identity)
    incorrect[index] = "invalid"

    with pytest.raises(CredentialRejected):
        create_session(manager, incorrect)


def test_workspace_capacity(manager, identity):
    for _ in range(manager.MAX_SESSIONS_PER_WORKSPACE):
        create_session(manager, identity)

    with pytest.raises(CredentialCapacityExceeded):
        create_session(manager, identity)


def test_global_capacity(manager, monkeypatch):
    monkeypatch.setattr(manager, "MAX_SESSIONS", 2)

    for _ in range(2):
        create_session(
            manager,
            (uuid4(), uuid4(), uuid4()),
        )

    with pytest.raises(CredentialCapacityExceeded):
        create_session(
            manager,
            (uuid4(), uuid4(), uuid4()),
        )


def test_expired_session_frees_capacity(
    manager, identity, monkeypatch
):
    start = datetime.now(timezone.utc)

    monkeypatch.setattr(
        manager, "_now", lambda: start
    )

    monkeypatch.setattr(
        manager, "MAX_SESSIONS_PER_WORKSPACE", 1
    )

    create_session(
        manager,
        identity,
        ttl_seconds=1,
    )

    monkeypatch.setattr(
        manager,
        "_now",
        lambda: start + timedelta(seconds=2),
    )

    create_session(manager, identity)

    assert len(manager._records) == 1


def test_workspace_cleanup(manager, identity):
    other_identity = uuid4(), uuid4(), uuid4()

    first = create_session(manager, identity)
    second = create_session(manager, identity)
    other = create_session(manager, other_identity)

    assert manager.revoke_workspace(identity[0]) == 2

    for session in (first, second):
        with pytest.raises(CredentialUnavailable):
            resolve_session(manager, identity, session)

    assert resolve_session(
        manager, other_identity, other
    ) == SECRET


def test_shutdown_cleanup(manager, identity):
    session = create_session(manager, identity)

    manager.clear()

    with pytest.raises(CredentialUnavailable):
        resolve_session(manager, identity, session)


def test_restart_loses_credentials(manager, identity):
    session = create_session(manager, identity)

    restarted = InMemoryCredentialManager()

    with pytest.raises(CredentialUnavailable):
        resolve_session(restarted, identity, session)


def test_simultaneous_session_capacity(manager, identity):
    barrier = Barrier(10, timeout=10)

    def attempt():
        barrier.wait()

        try:
            create_session(manager, identity)
            return "accepted"
        except CredentialCapacityExceeded:
            return "rejected"

    with ThreadPoolExecutor(max_workers=10) as executor:
        results = list(
            executor.map(lambda _: attempt(), range(10))
        )

    assert results.count("accepted") == 5
    assert results.count("rejected") == 5
    assert len(manager._records) == 5
