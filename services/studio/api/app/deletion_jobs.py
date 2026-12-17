from uuid import UUID

from .deletion_database import (
    DeletionDatabaseUnavailable,
    deletion_transaction,
)


def claim_job():
    with deletion_transaction() as cursor:
        cursor.execute(
            "SELECT * FROM studio.claim_workspace_deletion_job()"
        )
        return cursor.fetchone()


def renew_lease(job_id: UUID, lease_token: UUID):
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT studio.renew_workspace_deletion_lease(
                %s, %s
            ) AS lease_expires_at
            """,
            (job_id, lease_token),
        )
        row = cursor.fetchone()
        if not row:
            raise DeletionDatabaseUnavailable(
                "Lease renewal failed."
            )
        return row["lease_expires_at"]


def fail_job(
    job_id: UUID,
    lease_token: UUID,
    error_code: str,
) -> bool:
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT studio.fail_workspace_deletion_job(
                %s, %s, %s
            ) AS retry_allowed
            """,
            (job_id, lease_token, error_code),
        )
        row = cursor.fetchone()
        if not row:
            raise DeletionDatabaseUnavailable(
                "Job failure recording failed."
            )
        return row["retry_allowed"]


def list_storage_objects(
    job_id: UUID,
    lease_token: UUID,
):
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT *
            FROM studio.list_workspace_deletion_objects(
                %s, %s
            )
            """,
            (job_id, lease_token),
        )
        return cursor.fetchall()


def complete_storage_cleanup(
    job_id: UUID,
    lease_token: UUID,
) -> bool:
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT studio.complete_workspace_storage_cleanup(
                %s, %s
            ) AS completed
            """,
            (job_id, lease_token),
        )
        row = cursor.fetchone()
        if not row:
            raise DeletionDatabaseUnavailable(
                "Storage cleanup transition failed."
            )
        return row["completed"]


def complete_database_cleanup(
    job_id: UUID,
    lease_token: UUID,
) -> bool:
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT studio.complete_workspace_database_cleanup(
                %s, %s
            ) AS completed
            """,
            (job_id, lease_token),
        )
        row = cursor.fetchone()
        if not row:
            raise DeletionDatabaseUnavailable(
                "Database cleanup transition failed."
            )
        return row["completed"]


def complete_verification(
    job_id: UUID,
    lease_token: UUID,
) -> bool:
    with deletion_transaction() as cursor:
        cursor.execute(
            """
            SELECT studio.complete_workspace_deletion_verification(
                %s, %s
            ) AS completed
            """,
            (job_id, lease_token),
        )
        row = cursor.fetchone()
        if not row:
            raise DeletionDatabaseUnavailable(
                "Final verification failed."
            )
        return row["completed"]
