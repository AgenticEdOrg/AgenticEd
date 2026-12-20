from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock
from uuid import uuid4

import psycopg
import pytest

from app import cleanup_issuer_database as database
from app.deletion_credentials import StorageCredentialError


@pytest.fixture
def identifiers():
    return uuid4(), uuid4(), uuid4()


@pytest.fixture
def safe_role():
    return {
        "role_name": "studio_cleanup_issuer",
        "login_name": "studio_cleanup_issuer",
        "rolsuper": False,
        "rolbypassrls": False,
        "rolcreatedb": False,
        "rolcreaterole": False,
        "rolinherit": False,
        "rolreplication": False,
        "has_parent_roles": False,
    }


@pytest.fixture
def expiration():
    return (
        datetime.now(timezone.utc)
        + timedelta(minutes=5)
    )


@pytest.fixture
def connection(monkeypatch, safe_role, expiration):
    monkeypatch.setenv(
        "STUDIO_CLEANUP_ISSUER_DATABASE_URL",
        "postgresql://synthetic-test.invalid/test",
    )

    connect = MagicMock()
    conn = connect.return_value.__enter__.return_value
    cursor = conn.cursor.return_value.__enter__.return_value

    cursor.fetchone.side_effect = [
        safe_role,
        {"expires_at": expiration},
    ]

    monkeypatch.setattr(
        database.psycopg,
        "connect",
        connect,
    )

    return connect, cursor


def test_valid_lease(
    connection, identifiers, expiration
):
    connect, cursor = connection

    assert database.validate_cleanup_lease(
        *identifiers
    ) == expiration

    assert connect.call_args.kwargs["connect_timeout"] == 5

    query, parameters = cursor.execute.call_args.args

    assert "validate_cleanup_issuer_lease" in query
    assert parameters == identifiers
    assert "%s, %s, %s" in query


@pytest.mark.parametrize(
    "field",
    [
        "rolsuper",
        "rolbypassrls",
        "rolcreatedb",
        "rolcreaterole",
        "rolinherit",
        "rolreplication",
        "has_parent_roles",
    ],
)
def test_elevated_role_rejected(
    connection, identifiers, safe_role, field
):
    safe_role[field] = True

    with pytest.raises(
        StorageCredentialError,
        match="Unsafe issuer database role",
    ):
        database.validate_cleanup_lease(*identifiers)


@pytest.mark.parametrize(
    "field",
    ["role_name", "login_name"],
)
def test_incorrect_identity_rejected(
    connection, identifiers, safe_role, field
):
    safe_role[field] = "postgres"

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*identifiers)


def test_missing_role_rejected(
    connection, identifiers
):
    _, cursor = connection
    cursor.fetchone.side_effect = [None]

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*identifiers)


def test_missing_lease_rejected(
    connection, identifiers, safe_role
):
    _, cursor = connection
    cursor.fetchone.side_effect = [safe_role, None]

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*identifiers)


@pytest.mark.parametrize(
    "value",
    [None, "invalid", datetime(2026, 1, 1)],
)
def test_invalid_expiration_rejected(
    connection, identifiers, safe_role, value
):
    _, cursor = connection

    cursor.fetchone.side_effect = [
        safe_role,
        {"expires_at": value},
    ]

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*identifiers)


def test_connection_failure(
    connection, identifiers
):
    connect, _ = connection

    connect.side_effect = psycopg.OperationalError(
        "synthetic sensitive connection detail"
    )

    with pytest.raises(StorageCredentialError) as error:
        database.validate_cleanup_lease(*identifiers)

    assert "sensitive connection detail" not in str(error.value)


def test_database_authorization_denial(
    connection, identifiers
):
    _, cursor = connection

    cursor.execute.side_effect = [
        None,
        None,
        None,
        psycopg.errors.InsufficientPrivilege(
            "synthetic sensitive authorization detail"
        ),
    ]

    with pytest.raises(StorageCredentialError) as error:
        database.validate_cleanup_lease(*identifiers)

    assert "sensitive authorization detail" not in str(error.value)


def test_missing_database_configuration(
    connection, identifiers, monkeypatch
):
    connect, _ = connection

    monkeypatch.delenv(
        "STUDIO_CLEANUP_ISSUER_DATABASE_URL",
        raising=False,
    )

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*identifiers)

    connect.assert_not_called()


@pytest.mark.parametrize("index", [0, 1, 2])
def test_invalid_identifier_rejected(
    connection, identifiers, index
):
    connect, _ = connection

    values = list(identifiers)
    values[index] = "invalid"

    with pytest.raises(StorageCredentialError):
        database.validate_cleanup_lease(*values)

    connect.assert_not_called()


def test_database_timeouts_configured(
    connection, identifiers
):
    _, cursor = connection

    database.validate_cleanup_lease(*identifiers)

    statements = [
        call.args[0]
        for call in cursor.execute.call_args_list
    ]

    assert "SET LOCAL statement_timeout = '5000ms'" in statements
    assert "SET LOCAL lock_timeout = '2000ms'" in statements
