from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app import saved_runs
from app.database import DatabaseUnavailable
from app.run_schemas import CreateSavedRun


WORKSPACE_ID = uuid4()
RUN_ID = uuid4()


def corrupted_row():
    return {
        "id": RUN_ID,
        "workspace_id": WORKSPACE_ID,
        "experiment_id": "scores-to-probabilities",
        "schema_version": "1.0.0",
        "parameters": {"scores": [2, 1, 0]},
        "result": {
            "probabilities": [0.5, 0.3, 0.2],
            "unexpected": "private-test-marker",
        },
        "evidence_type": "illustrative",
        "execution_type": "server",
        "created_at": datetime.now(timezone.utc),
    }


@pytest.fixture
def mock_database(monkeypatch):
    cursor = MagicMock()
    cursor.fetchone.return_value = corrupted_row()
    cursor.fetchall.return_value = [corrupted_row()]

    state = {
        "committed": False,
        "rolled_back": False,
    }

    @contextmanager
    def transaction(workspace_id):
        assert workspace_id == WORKSPACE_ID

        try:
            yield cursor
        except Exception:
            state["rolled_back"] = True
            raise
        else:
            state["committed"] = True

    monkeypatch.setattr(
        saved_runs,
        "workspace_transaction",
        transaction,
    )

    return cursor, state


def test_corrupted_record_retrieval(mock_database):
    cursor, state = mock_database

    with pytest.raises(DatabaseUnavailable) as error:
        saved_runs.get_saved_run(
            WORKSPACE_ID,
            RUN_ID,
        )

    assert str(error.value) == (
        "Unable to retrieve saved run."
    )
    assert state["rolled_back"]
    assert not state["committed"]


def test_corrupted_record_listing(mock_database):
    cursor, state = mock_database

    with pytest.raises(DatabaseUnavailable) as error:
        saved_runs.list_saved_runs(WORKSPACE_ID)

    assert str(error.value) == (
        "Unable to list saved runs."
    )
    assert state["rolled_back"]
    assert not state["committed"]


def test_corrupted_insert_response(
    monkeypatch, mock_database
):
    cursor, state = mock_database

    request = CreateSavedRun(
        experiment_id="scores-to-probabilities",
        schema_version="1.0.0",
        parameters={"scores": [2, 1, 0]},
    )

    output = saved_runs.execute_experiment(request)

    monkeypatch.setattr(
        saved_runs,
        "execute_experiment",
        lambda _: output,
    )

    with pytest.raises(DatabaseUnavailable) as error:
        saved_runs.create_saved_run(
            WORKSPACE_ID,
            request,
        )

    assert str(error.value) == (
        "Unable to save experiment run."
    )
    assert state["rolled_back"]
    assert not state["committed"]
    cursor.execute.assert_called_once()


def test_invalid_execution_never_opens_database(
    monkeypatch,
):
    from app.experiment_execution import (
        ExperimentUnavailable,
    )

    transaction = MagicMock()

    monkeypatch.setattr(
        saved_runs,
        "workspace_transaction",
        transaction,
    )

    def reject(_):
        raise ExperimentUnavailable(
            "Invalid experiment output."
        )

    monkeypatch.setattr(
        saved_runs,
        "execute_experiment",
        reject,
    )

    request = CreateSavedRun(
        experiment_id="scores-to-probabilities",
        schema_version="1.0.0",
        parameters={"scores": [2, 1, 0]},
    )

    with pytest.raises(ExperimentUnavailable):
        saved_runs.create_saved_run(
            WORKSPACE_ID,
            request,
        )

    transaction.assert_not_called()
