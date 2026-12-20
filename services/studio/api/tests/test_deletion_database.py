from unittest.mock import MagicMock

import psycopg
import pytest

from app import deletion_database as db


@pytest.fixture
def connection(monkeypatch):
    monkeypatch.setenv(
        "STUDIO_DELETION_DATABASE_URL",
        "postgresql://mock.invalid/test",
    )

    conn = MagicMock()
    conn.__enter__.return_value = conn

    cursor = conn.cursor.return_value.__enter__.return_value

    cursor.fetchone.return_value = {
        "role_name": "studio_deletion_worker",
        "login_name": "studio_deletion_worker",
        "rolsuper": False,
        "rolbypassrls": False,
        "rolcreatedb": False,
        "rolcreaterole": False,
        "rolinherit": False,
        "rolreplication": False,
    }

    def fetchone():
        query = cursor.execute.call_args.args[0]

        if "pg_auth_members" in query:
            return cursor.membership_response

        return cursor.fetchone.return_value

    cursor.membership_response = {
        "has_parent_roles": False
    }

    cursor.fetchone.side_effect = fetchone

    connect = MagicMock(return_value=conn)

    monkeypatch.setattr(
        db.psycopg, "connect", connect
    )

    return conn, cursor, connect


def test_missing_configuration(monkeypatch):
    monkeypatch.delenv(
        "STUDIO_DELETION_DATABASE_URL",
        raising=False,
    )

    with pytest.raises(db.DeletionDatabaseUnavailable):
        db.get_deletion_database_url()


def test_safe_worker_role(connection):
    conn, cursor, connect = connection

    with db.deletion_transaction() as result:
        assert result is cursor

    assert connect.call_args.kwargs["connect_timeout"] == 5


def test_transaction_timeouts(connection):
    conn, cursor, connect = connection

    with db.deletion_transaction():
        pass

    queries = [
        call.args[0]
        for call in cursor.execute.call_args_list
    ]

    assert any("statement_timeout" in q for q in queries)
    assert any("lock_timeout" in q for q in queries)


@pytest.mark.parametrize(
    "field,value",
    [
        ("role_name", "postgres"),
        ("login_name", "postgres"),
        ("rolsuper", True),
        ("rolbypassrls", True),
        ("rolcreatedb", True),
        ("rolcreaterole", True),
        ("rolinherit", True),
        ("rolreplication", True),
    ],
)
def test_unsafe_roles_rejected(connection, field, value):
    conn, cursor, connect = connection

    cursor.fetchone.return_value[field] = value

    with pytest.raises(
        db.DeletionDatabaseUnavailable,
        match="Unsafe deletion database role",
    ):
        with db.deletion_transaction():
            pytest.fail("Unsafe role accepted")


def test_missing_role(connection):
    conn, cursor, connect = connection
    cursor.fetchone.return_value = None

    with pytest.raises(db.DeletionDatabaseUnavailable):
        with db.deletion_transaction():
            pytest.fail("Missing role accepted")


def test_connection_failure(connection):
    conn, cursor, connect = connection

    connect.side_effect = psycopg.OperationalError(
        "synthetic-sensitive-information"
    )

    with pytest.raises(
        db.DeletionDatabaseUnavailable
    ) as error:
        with db.deletion_transaction():
            pass

    assert "synthetic-sensitive-information" not in str(
        error.value
    )


def test_sql_failure_redacted(connection):
    conn, cursor, connect = connection

    cursor.execute.side_effect = psycopg.DatabaseError(
        "synthetic-sensitive-information"
    )

    with pytest.raises(
        db.DeletionDatabaseUnavailable
    ) as error:
        with db.deletion_transaction():
            pass

    assert "synthetic-sensitive-information" not in str(
        error.value
    )


def test_unexpected_error_propagates(connection):
    with pytest.raises(RuntimeError, match="test failure"):
        with db.deletion_transaction():
            raise RuntimeError("test failure")



@pytest.mark.parametrize(
    "membership_response",
    [
        {"has_parent_roles": True},
        None,
        {"has_parent_roles": None},
    ],
)
def test_unsafe_membership_rejected(
    connection, membership_response
):
    conn, cursor, connect = connection

    cursor.membership_response = membership_response

    with pytest.raises(
        db.DeletionDatabaseUnavailable,
        match="Unsafe deletion role membership",
    ):
        with db.deletion_transaction():
            pytest.fail("Unsafe membership accepted")
