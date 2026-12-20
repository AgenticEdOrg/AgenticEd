from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app import deletion_jobs
from app.deletion_database import DeletionDatabaseUnavailable


JOB_ID = uuid4()
LEASE_TOKEN = uuid4()
WORKSPACE_ID = uuid4()
EXPIRY = datetime.now(timezone.utc)


@pytest.fixture
def cursor(monkeypatch):
    mock_cursor = MagicMock()

    @contextmanager
    def fake_transaction():
        yield mock_cursor

    monkeypatch.setattr(
        deletion_jobs,
        "deletion_transaction",
        fake_transaction,
    )

    return mock_cursor


def test_claim_job(cursor):
    row = {
        "job_id": JOB_ID,
        "workspace_id": WORKSPACE_ID,
        "stage": "storage_cleanup",
        "lease_token": LEASE_TOKEN,
        "attempt_count": 1,
        "lease_expires_at": EXPIRY,
    }

    cursor.fetchone.return_value = row

    assert deletion_jobs.claim_job() == row

    cursor.execute.assert_called_once_with(
        "SELECT * FROM studio.claim_workspace_deletion_job()"
    )


def test_claim_no_job(cursor):
    cursor.fetchone.return_value = None
    assert deletion_jobs.claim_job() is None


def test_renew_lease(cursor):
    cursor.fetchone.return_value = {
        "lease_expires_at": EXPIRY
    }

    assert deletion_jobs.renew_lease(
        JOB_ID, LEASE_TOKEN
    ) == EXPIRY

    query, params = cursor.execute.call_args.args

    assert "studio.renew_workspace_deletion_lease" in query
    assert params == (JOB_ID, LEASE_TOKEN)


@pytest.mark.parametrize("retry_allowed", [True, False])
def test_fail_job(cursor, retry_allowed):
    cursor.fetchone.return_value = {
        "retry_allowed": retry_allowed
    }

    assert deletion_jobs.fail_job(
        JOB_ID,
        LEASE_TOKEN,
        "worker_timeout",
    ) is retry_allowed

    query, params = cursor.execute.call_args.args

    assert "studio.fail_workspace_deletion_job" in query
    assert params == (
        JOB_ID,
        LEASE_TOKEN,
        "worker_timeout",
    )


def test_list_storage_objects(cursor):
    rows = [{
        "bucket_id": "studio-private",
        "object_name": f"{WORKSPACE_ID}/tests/file.txt",
    }]

    cursor.fetchall.return_value = rows

    assert deletion_jobs.list_storage_objects(
        JOB_ID, LEASE_TOKEN
    ) == rows

    query, params = cursor.execute.call_args.args

    assert "studio.list_workspace_deletion_objects" in query
    assert params == (JOB_ID, LEASE_TOKEN)


def test_list_empty_storage(cursor):
    cursor.fetchall.return_value = []

    assert deletion_jobs.list_storage_objects(
        JOB_ID, LEASE_TOKEN
    ) == []


@pytest.mark.parametrize(
    "operation,function_name",
    [
        (
            deletion_jobs.complete_storage_cleanup,
            "complete_workspace_storage_cleanup",
        ),
        (
            deletion_jobs.complete_database_cleanup,
            "complete_workspace_database_cleanup",
        ),
        (
            deletion_jobs.complete_verification,
            "complete_workspace_deletion_verification",
        ),
    ],
)
@pytest.mark.parametrize("completed", [True, False])
def test_stage_completion(
    cursor, operation, function_name, completed
):
    cursor.fetchone.return_value = {
        "completed": completed
    }

    assert operation(
        JOB_ID, LEASE_TOKEN
    ) is completed

    query, params = cursor.execute.call_args.args

    assert f"studio.{function_name}" in query
    assert params == (JOB_ID, LEASE_TOKEN)


@pytest.mark.parametrize(
    "operation,args",
    [
        (deletion_jobs.renew_lease, ()),
        (
            deletion_jobs.fail_job,
            ("worker_timeout",),
        ),
        (deletion_jobs.complete_storage_cleanup, ()),
        (deletion_jobs.complete_database_cleanup, ()),
        (deletion_jobs.complete_verification, ()),
    ],
)
def test_missing_response(cursor, operation, args):
    cursor.fetchone.return_value = None

    with pytest.raises(DeletionDatabaseUnavailable):
        operation(JOB_ID, LEASE_TOKEN, *args)
