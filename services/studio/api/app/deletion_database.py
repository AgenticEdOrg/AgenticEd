import os
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row


class DeletionDatabaseUnavailable(RuntimeError):
    pass


def get_deletion_database_url() -> str:
    url = os.getenv(
        "STUDIO_DELETION_DATABASE_URL", ""
    ).strip()

    if not url:
        raise DeletionDatabaseUnavailable(
            "Deletion database is not configured."
        )

    return url


@contextmanager
def deletion_transaction():
    try:
        connection = psycopg.connect(
            get_deletion_database_url(),
            connect_timeout=5,
            row_factory=dict_row,
        )
    except psycopg.Error:
        raise DeletionDatabaseUnavailable(
            "Deletion database is unavailable."
        ) from None

    try:
        with connection:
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
                            rolreplication
                        FROM pg_catalog.pg_roles
                        WHERE rolname = current_user
                        """
                    )

                    role = cursor.fetchone()

                    if (
                        not role
                        or role["role_name"]
                            != "studio_deletion_worker"
                        or role["login_name"]
                            != "studio_deletion_worker"
                        or role["rolsuper"]
                        or role["rolbypassrls"]
                        or role["rolcreatedb"]
                        or role["rolcreaterole"]
                        or role["rolinherit"]
                        or role["rolreplication"]
                    ):
                        raise DeletionDatabaseUnavailable(
                            "Unsafe deletion database role."
                        )

                    cursor.execute(
                        """
                        SELECT EXISTS (
                            SELECT 1
                            FROM pg_catalog.pg_auth_members m
                            JOIN pg_catalog.pg_roles r
                              ON r.oid = m.member
                            WHERE r.rolname = current_user
                        ) AS has_parent_roles
                        """
                    )

                    membership = cursor.fetchone()

                    if (
                        not membership
                        or membership["has_parent_roles"]
                            is not False
                    ):
                        raise DeletionDatabaseUnavailable(
                            "Unsafe deletion role membership."
                        )

                    yield cursor

    except psycopg.Error:
        raise DeletionDatabaseUnavailable(
            "Deletion database operation failed."
        ) from None
