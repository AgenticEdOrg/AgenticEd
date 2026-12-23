import time

from . import deletion_jobs as jobs
from .deletion_database import DeletionDatabaseUnavailable
from .deletion_storage import (
    StorageCleanupAdapter,
    StorageCleanupContext,
    StorageCleanupError,
    cleanup_storage_batch,
)


MAX_STORAGE_BATCHES = 20
MAX_JOB_EXECUTION_SECONDS = 120.0


class DeletionWorkerError(RuntimeError):
    pass


class DeletionWorkerTimeout(DeletionWorkerError):
    pass


def check_deadline(deadline: float) -> None:
    if time.monotonic() >= deadline:
        raise DeletionWorkerTimeout(
            "Deletion worker execution budget exceeded."
        )


def process_next_job(
    adapter: StorageCleanupAdapter,
) -> str:
    job = jobs.claim_job()

    if job is None:
        return "idle"

    job_id = job["job_id"]
    workspace_id = job["workspace_id"]
    lease_token = job["lease_token"]
    stage = job["stage"]

    context = StorageCleanupContext(
        job_id=job_id,
        workspace_id=workspace_id,
        lease_token=lease_token,
    )

    deadline = (
        time.monotonic() + MAX_JOB_EXECUTION_SECONDS
    )

    error_code = "temporary_unavailable"

    try:
        if stage == "storage_cleanup":
            error_code = "storage_cleanup_failed"

            for _ in range(MAX_STORAGE_BATCHES):
                check_deadline(deadline)
                jobs.renew_lease(job_id, lease_token)

                check_deadline(deadline)
                rows = jobs.list_storage_objects(
                    job_id, lease_token
                )

                if not rows:
                    break

                check_deadline(deadline)
                cleanup_storage_batch(
                    adapter,
                    context,
                    rows,
                )
            else:
                check_deadline(deadline)
                jobs.renew_lease(job_id, lease_token)

                check_deadline(deadline)
                if jobs.list_storage_objects(
                    job_id, lease_token
                ):
                    raise DeletionWorkerError(
                        "Storage cleanup batch limit reached."
                    )

            check_deadline(deadline)
            jobs.renew_lease(job_id, lease_token)

            check_deadline(deadline)
            if jobs.complete_storage_cleanup(
                job_id, lease_token
            ) is not True:
                raise DeletionWorkerError(
                    "Storage cleanup incomplete."
                )

            stage = "database_cleanup"

        if stage == "database_cleanup":
            error_code = "database_cleanup_failed"

            check_deadline(deadline)
            jobs.renew_lease(job_id, lease_token)

            check_deadline(deadline)
            if jobs.complete_database_cleanup(
                job_id, lease_token
            ) is not True:
                raise DeletionWorkerError(
                    "Database cleanup incomplete."
                )

            stage = "verification"

        if stage == "verification":
            error_code = "verification_failed"

            check_deadline(deadline)
            jobs.renew_lease(job_id, lease_token)

            check_deadline(deadline)
            if jobs.complete_verification(
                job_id, lease_token
            ) is not True:
                raise DeletionWorkerError(
                    "Deletion verification incomplete."
                )

            return "completed"

        raise DeletionWorkerError(
            "Unexpected deletion stage."
        )

    except (
        DeletionWorkerError,
        StorageCleanupError,
        DeletionDatabaseUnavailable,
    ) as exc:
        if isinstance(exc, DeletionWorkerTimeout):
            error_code = "worker_timeout"

        try:
            retry_allowed = jobs.fail_job(
                job_id,
                lease_token,
                error_code,
            )
        except DeletionDatabaseUnavailable:
            return "lease_or_database_unavailable"

        if retry_allowed:
            return "retry_scheduled"

        return "failed"
