from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app import deletion_worker as worker
from app.deletion_database import DeletionDatabaseUnavailable
from app.deletion_storage import StorageCleanupContext, StorageCleanupError


JOB_ID = uuid4()
WORKSPACE_ID = uuid4()
LEASE_TOKEN = uuid4()


@pytest.fixture
def dependencies(monkeypatch):
    jobs = MagicMock()
    adapter = MagicMock()

    jobs.claim_job.return_value = {
        "job_id": JOB_ID,
        "workspace_id": WORKSPACE_ID,
        "lease_token": LEASE_TOKEN,
        "stage": "storage_cleanup",
        "attempt_count": 1,
    }

    jobs.list_storage_objects.return_value = []
    jobs.complete_storage_cleanup.return_value = True
    jobs.complete_database_cleanup.return_value = True
    jobs.complete_verification.return_value = True
    jobs.fail_job.return_value = True

    monkeypatch.setattr(worker, "jobs", jobs)

    return jobs, adapter


def test_no_job(dependencies):
    jobs, adapter = dependencies
    jobs.claim_job.return_value = None

    assert worker.process_next_job(adapter) == "idle"

    jobs.renew_lease.assert_not_called()
    adapter.remove_objects.assert_not_called()


def test_complete_empty_workspace(dependencies):
    jobs, adapter = dependencies

    assert worker.process_next_job(adapter) == "completed"

    jobs.complete_storage_cleanup.assert_called_once_with(
        JOB_ID, LEASE_TOKEN
    )

    jobs.complete_database_cleanup.assert_called_once_with(
        JOB_ID, LEASE_TOKEN
    )

    jobs.complete_verification.assert_called_once_with(
        JOB_ID, LEASE_TOKEN
    )

    adapter.remove_objects.assert_not_called()
    jobs.fail_job.assert_not_called()


def test_storage_objects_removed(dependencies):
    jobs, adapter = dependencies

    name = f"{WORKSPACE_ID}/papers/test.pdf"

    jobs.list_storage_objects.side_effect = [
        [{
            "bucket_id": "studio-private",
            "object_name": name,
        }],
        [],
    ]

    assert worker.process_next_job(adapter) == "completed"

    adapter.remove_objects.assert_called_once_with(
        StorageCleanupContext(JOB_ID, WORKSPACE_ID, LEASE_TOKEN),
        "studio-private",
        (name,),
    )


def test_resume_database_cleanup(dependencies):
    jobs, adapter = dependencies

    jobs.claim_job.return_value["stage"] = "database_cleanup"

    assert worker.process_next_job(adapter) == "completed"

    jobs.list_storage_objects.assert_not_called()
    jobs.complete_storage_cleanup.assert_not_called()
    jobs.complete_database_cleanup.assert_called_once()


def test_resume_verification(dependencies):
    jobs, adapter = dependencies

    jobs.claim_job.return_value["stage"] = "verification"

    assert worker.process_next_job(adapter) == "completed"

    jobs.complete_storage_cleanup.assert_not_called()
    jobs.complete_database_cleanup.assert_not_called()
    jobs.complete_verification.assert_called_once()


@pytest.mark.parametrize(
    "operation,error_code",
    [
        (
            "complete_storage_cleanup",
            "storage_cleanup_failed",
        ),
        (
            "complete_database_cleanup",
            "database_cleanup_failed",
        ),
        (
            "complete_verification",
            "verification_failed",
        ),
    ],
)
def test_incomplete_stage(
    dependencies, operation, error_code
):
    jobs, adapter = dependencies

    getattr(jobs, operation).return_value = False

    assert worker.process_next_job(adapter) == "retry_scheduled"

    jobs.fail_job.assert_called_once_with(
        JOB_ID, LEASE_TOKEN, error_code
    )


def test_storage_adapter_failure(dependencies):
    jobs, adapter = dependencies

    jobs.list_storage_objects.return_value = [{
        "bucket_id": "studio-private",
        "object_name": f"{WORKSPACE_ID}/test.pdf",
    }]

    adapter.remove_objects.side_effect = (
        StorageCleanupError("Synthetic failure")
    )

    assert worker.process_next_job(adapter) == "retry_scheduled"

    jobs.complete_database_cleanup.assert_not_called()
    jobs.complete_verification.assert_not_called()

    jobs.fail_job.assert_called_once_with(
        JOB_ID, LEASE_TOKEN, "storage_cleanup_failed"
    )


def test_cross_workspace_rejected(dependencies):
    jobs, adapter = dependencies

    jobs.list_storage_objects.return_value = [{
        "bucket_id": "studio-private",
        "object_name": f"{uuid4()}/test.pdf",
    }]

    assert worker.process_next_job(adapter) == "retry_scheduled"

    adapter.remove_objects.assert_not_called()
    jobs.complete_database_cleanup.assert_not_called()


def test_lease_failure(dependencies):
    jobs, adapter = dependencies

    jobs.renew_lease.side_effect = (
        DeletionDatabaseUnavailable("Lease unavailable")
    )

    assert worker.process_next_job(adapter) == "retry_scheduled"

    adapter.remove_objects.assert_not_called()
    jobs.complete_database_cleanup.assert_not_called()


def test_failure_recording_unavailable(dependencies):
    jobs, adapter = dependencies

    jobs.renew_lease.side_effect = (
        DeletionDatabaseUnavailable("Lease unavailable")
    )

    jobs.fail_job.side_effect = (
        DeletionDatabaseUnavailable("Database unavailable")
    )

    assert worker.process_next_job(adapter) == (
        "lease_or_database_unavailable"
    )


def test_attempt_limit_reached(dependencies):
    jobs, adapter = dependencies

    jobs.complete_storage_cleanup.return_value = False
    jobs.fail_job.return_value = False

    assert worker.process_next_job(adapter) == "failed"

    jobs.complete_database_cleanup.assert_not_called()


def test_unknown_stage(dependencies):
    jobs, adapter = dependencies

    jobs.claim_job.return_value["stage"] = "unexpected"

    assert worker.process_next_job(adapter) == "retry_scheduled"

    jobs.fail_job.assert_called_once_with(
        JOB_ID, LEASE_TOKEN, "temporary_unavailable"
    )


def test_storage_batch_limit(dependencies, monkeypatch):
    jobs, adapter = dependencies

    monkeypatch.setattr(worker, "MAX_STORAGE_BATCHES", 2)

    jobs.list_storage_objects.return_value = [{
        "bucket_id": "studio-private",
        "object_name": f"{WORKSPACE_ID}/test.pdf",
    }]

    assert worker.process_next_job(adapter) == "retry_scheduled"

    assert adapter.remove_objects.call_count == 2

    jobs.complete_database_cleanup.assert_not_called()


def test_claim_database_unavailable(dependencies):
    jobs, adapter = dependencies

    jobs.claim_job.side_effect = (
        DeletionDatabaseUnavailable("Database unavailable")
    )

    with pytest.raises(DeletionDatabaseUnavailable):
        worker.process_next_job(adapter)

    adapter.remove_objects.assert_not_called()
    jobs.fail_job.assert_not_called()
