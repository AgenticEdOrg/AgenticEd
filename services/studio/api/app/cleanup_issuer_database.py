import os
from datetime import datetime
from uuid import UUID

import psycopg
from psycopg.rows import dict_row

from .deletion_credentials import StorageCredentialError


def validate_cleanup_lease(
    job_id: UUID,
    workspace_id: UUID,
    lease_token: UUID,
) -> datetime:
    if not all(
        isinstance(value, UUID)
        for value in (job_id, workspace_id, lease_token)
    ):
        raise StorageCredentialError(
            "Invalid cleanup authorization."
        )

    url = os.getenv(
        "STUDIO_CLEANUP_ISSUER_DATABASE_URL", ""
    ).strip()

    if not url:
        raise StorageCredentialError(
            "Issuer database unavailable."
        )

    try:
        with psycopg.connect(
            url,
            connect_timeout=5,
            row_factory=dict_row,
        ) as connection:
            with connection.transaction():
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SET LOCAL statement_timeout = '5000ms'"
                    )
                    cursor.execute(
                        "SET LOCAL lock_timeout = '2000ms'"
                    )

                    cursor.execute(
                        """
                        SELECT
                            current_user::text AS role_name,
                            session_user::text AS login_name,
                            rolsuper,
                            rolbypassrls,
                            rolcreatedb,
                            rolcreaterole,
                            rolinherit,
                            rolreplication,
                            EXISTS (
                                SELECT 1
                                FROM pg_catalog.pg_auth_members m
                                WHERE m.member = r.oid
                            ) AS has_parent_roles
                        FROM pg_catalog.pg_roles r
                        WHERE rolname = current_user
                        """
                    )

                    role = cursor.fetchone()

                    if (
                        not role
                        or role["role_name"]
                            != "studio_cleanup_issuer"
                        or role["login_name"]
                            != "studio_cleanup_issuer"
                        or any(
                            role[key] is not False
                            for key in (
                                "rolsuper",
                                "rolbypassrls",
                                "rolcreatedb",
                                "rolcreaterole",
                                "rolinherit",
                                "rolreplication",
                                "has_parent_roles",
                            )
                        )
                    ):
                        raise StorageCredentialError(
                            "Unsafe issuer database role."
                        )

                    cursor.execute(
                        """
                        SELECT studio.validate_cleanup_issuer_lease(
                            %s, %s, %s
                        ) AS expires_at
                        """,
                        (job_id, workspace_id, lease_token),
                    )

                    row = cursor.fetchone()

                    if not row:
                        raise StorageCredentialError(
                            "Cleanup authorization unavailable."
                        )

                    expires_at = row["expires_at"]

                    if (
                        not isinstance(expires_at, datetime)
                        or expires_at.tzinfo is None
                        or expires_at.utcoffset() is None
                    ):
                        raise StorageCredentialError(
                            "Invalid cleanup lease expiration."
                        )

                    return expires_at

    except psycopg.Error:
        raise StorageCredentialError(
            "Cleanup authorization unavailable."
        ) from None
