from unittest.mock import MagicMock
from uuid import uuid4

import psycopg
import pytest

from app import database


SAFE_ROLE = {
    "role_name": "studio_backend",
    "login_name": "studio_backend",
    "rolsuper": False,
    "rolbypassrls": False,
    "rolcreatedb": False,
    "rolcreaterole": False,
}


@pytest.fixture
def mock_database(monkeypatch):
    connection = MagicMock()
    cursor = MagicMock()

    connection.cursor.return_value.__enter__.return_value = cursor
    cursor.fetchone.return_value = SAFE_ROLE.copy()

    connect = MagicMock(return_value=connection)

    monkeypatch.setattr(database.psycopg, "connect", connect)
    monkeypatch.setenv(
        "STUDIO_DATABASE_URL",
        "postgresql://mock-user@localhost/mock-db",
    )

    return connection, cursor, connect


def test_missing_database_configuration(monkeypatch):
    monkeypatch.delenv("STUDIO_DATABASE_URL", raising=False)

    with pytest.raises(database.DatabaseUnavailable):
        database.get_database_url()


def test_workspace_transaction(mock_database):
    connection, cursor, connect = mock_database
    workspace_id = uuid4()

    with database.workspace_transaction(workspace_id) as result:
        assert result is cursor

    assert connect.call_args.kwargs["connect_timeout"] == 5

    cursor.execute.assert_any_call(
        "SET LOCAL statement_timeout = '5000ms'"
    )

    cursor.execute.assert_any_call(
        "SET LOCAL lock_timeout = '2000ms'"
    )

    cursor.execute.assert_any_call(
        "SELECT set_config('studio.workspace_id', %s, true)",
        (str(workspace_id),),
    )

    connection.transaction.assert_called_once()
    connection.__exit__.assert_called_once()


@pytest.mark.parametrize("field,value", [
    ("role_name", "postgres"),
    ("login_name", "postgres"),
    ("rolsuper", True),
    ("rolbypassrls", True),
    ("rolcreatedb", True),
    ("rolcreaterole", True),
])
def test_unsafe_role_rejected(mock_database, field, value):
    connection, cursor, connect = mock_database

    cursor.fetchone.return_value = {
        **SAFE_ROLE,
        field: value,
    }

    with pytest.raises(database.DatabaseUnavailable):
        with database.workspace_transaction(uuid4()):
            pytest.fail("Unsafe role accepted")

    assert not any(
        "set_config" in str(call)
        for call in cursor.execute.call_args_list
    )


def test_missing_role_rejected(mock_database):
    connection, cursor, connect = mock_database
    cursor.fetchone.return_value = None

    with pytest.raises(database.DatabaseUnavailable):
        with database.workspace_transaction(uuid4()):
            pytest.fail("Missing role accepted")


def test_connection_failure_redacted(mock_database):
    connection, cursor, connect = mock_database

    connect.side_effect = psycopg.OperationalError(
        "sensitive connection details"
    )

    with pytest.raises(database.DatabaseUnavailable) as error:
        with database.workspace_transaction(uuid4()):
            pytest.fail("Connection should not succeed")

    assert "sensitive connection details" not in str(error.value)


def test_transaction_exception_propagates(mock_database):
    connection, cursor, connect = mock_database

    with pytest.raises(RuntimeError):
        with database.workspace_transaction(uuid4()):
            raise RuntimeError("Simulated operation failure")

    transaction = connection.transaction.return_value

    assert transaction.__exit__.call_args.args[0] is RuntimeError
    assert connection.__exit__.call_args.args[0] is RuntimeError


def test_database_operation_failure_redacted(mock_database):
    with pytest.raises(database.DatabaseUnavailable) as error:
        with database.workspace_transaction(uuid4()):
            raise psycopg.OperationalError("sensitive SQL details")

    assert "sensitive SQL details" not in str(error.value)


def test_commit_failure_redacted(mock_database):
    connection, cursor, connect = mock_database

    connection.transaction.return_value.__exit__.side_effect = (
        psycopg.OperationalError("sensitive commit details")
    )

    with pytest.raises(database.DatabaseUnavailable) as error:
        with database.workspace_transaction(uuid4()):
            pass

    assert "sensitive commit details" not in str(error.value)
