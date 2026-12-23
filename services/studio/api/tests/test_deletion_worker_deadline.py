from unittest.mock import MagicMock
from uuid import uuid4

import pytest

from app import deletion_worker as worker
from app.deletion_database import DeletionDatabaseUnavailable


@pytest.fixture
def environment(monkeypatch):
    clock = MagicMock(return_value=1000.0)

    monkeypatch.setattr(
        worker.time, "monotonic", clock
    )

    job = {
        "job_id": uuid4(),
        "workspace_id": uuid4(),
        "lease_token": uuid4(),
        "stage": "storage_cleanup",
    }

    jobs = MagicMock()
    jobs.claim_job.return_value = job
    jobs.list_storage_objects.return_value = []
    jobs.complete_storage_cleanup.return_value = True
    jobs.complete_database_cleanup.return_value = True
    jobs.complete_verification.return_value = True
    jobs.fail_job.return_value = True

    monkeypatch.setattr(worker, "jobs", jobs)

    cleanup = MagicMock()

    monkeypatch.setattr(
        worker, "cleanup_storage_batch", cleanup
    )

    return clock, job, jobs, cleanup


def test_deadline_configuration():
    assert worker.MAX_JOB_EXECUTION_SECONDS == 120.0


def test_before_deadline(environment):
    clock, _, _, _ = environment
    clock.return_value = 1119.99

    worker.check_deadline(1120.0)


@pytest.mark.parametrize(
    "current_time", [1120.0, 1120.01, 1300.0]
)
def test_expired_deadline(environment, current_time):
    clock, _, _, _ = environment
    clock.return_value = current_time

    with pytest.raises(worker.DeletionWorkerTimeout):
        worker.check_deadline(1120.0)


def test_normal_completion(environment):
    _, _, jobs, _ = environment

    assert worker.process_next_job(
        MagicMock()
    ) == "completed"

    jobs.complete_verification.assert_called_once()
    jobs.fail_job.assert_not_called()


def test_idle_worker(environment):
    _, _, jobs, cleanup = environment
    jobs.claim_job.return_value = None

    assert worker.process_next_job(
        MagicMock()
    ) == "idle"

    jobs.renew_lease.assert_not_called()
    jobs.fail_job.assert_not_called()
    cleanup.assert_not_called()


@pytest.mark.parametrize(
    "stage",
    ["storage_cleanup", "database_cleanup", "verification"],
)
def test_timeout_before_stage_operation(environment, stage):
    clock, job, jobs, cleanup = environment
    job["stage"] = stage

    clock.side_effect = [1000.0, 1120.0]

    assert worker.process_next_job(
        MagicMock()
    ) == "retry_scheduled"

    jobs.renew_lease.assert_not_called()
    jobs.list_storage_objects.assert_not_called()
    jobs.complete_storage_cleanup.assert_not_called()
    jobs.complete_database_cleanup.assert_not_called()
    jobs.complete_verification.assert_not_called()
    cleanup.assert_not_called()

    jobs.fail_job.assert_called_once_with(
        job["job_id"],
        job["lease_token"],
        "worker_timeout",
    )


def test_timeout_after_storage_listing(environment):
    clock, job, jobs, cleanup = environment

    def slow_listing(*args):
        clock.return_value = 1120.0
        return [{"object_name": "synthetic"}]

    jobs.list_storage_objects.side_effect = slow_listing

    assert worker.process_next_job(
        MagicMock()
    ) == "retry_scheduled"

    cleanup.assert_not_called()
    jobs.complete_storage_cleanup.assert_not_called()

    jobs.fail_job.assert_called_once_with(
        job["job_id"],
        job["lease_token"],
        "worker_timeout",
    )


def test_timeout_after_cleanup_batch(environment):
    clock, job, jobs, cleanup = environment

    jobs.list_storage_objects.return_value = [
        {"object_name": "synthetic"}
    ]

    def slow_cleanup(*args):
        clock.return_value = 1120.0

    cleanup.side_effect = slow_cleanup

    assert worker.process_next_job(
        MagicMock()
    ) == "retry_scheduled"

    cleanup.assert_called_once()
    jobs.renew_lease.assert_called_once()
    jobs.complete_storage_cleanup.assert_not_called()

    jobs.fail_job.assert_called_once_with(
        job["job_id"],
        job["lease_token"],
        "worker_timeout",
    )


def test_timeout_between_stages(environment):
    clock, job, jobs, _ = environment

    def slow_completion(*args):
        clock.return_value = 1120.0
        return True

    jobs.complete_storage_cleanup.side_effect = (
        slow_completion
    )

    assert worker.process_next_job(
        MagicMock()
    ) == "retry_scheduled"

    jobs.complete_storage_cleanup.assert_called_once()
    jobs.complete_database_cleanup.assert_not_called()
    jobs.complete_verification.assert_not_called()

    jobs.fail_job.assert_called_once_with(
        job["job_id"],
        job["lease_token"],
        "worker_timeout",
    )


def test_timeout_at_attempt_limit(environment):
    clock, job, jobs, _ = environment

    clock.side_effect = [1000.0, 1120.0]
    jobs.fail_job.return_value = False

    assert worker.process_next_job(
        MagicMock()
    ) == "failed"

    jobs.fail_job.assert_called_once_with(
        job["job_id"],
        job["lease_token"],
        "worker_timeout",
    )


def test_timeout_with_unavailable_database(environment):
    clock, _, jobs, _ = environment

    clock.side_effect = [1000.0, 1120.0]

    jobs.fail_job.side_effect = (
        DeletionDatabaseUnavailable("Unavailable")
    )

    assert worker.process_next_job(
        MagicMock()
    ) == "lease_or_database_unavailable"

    jobs.fail_job.assert_called_once()
    jobs.complete_verification.assert_not_called()
