import os
from contextlib import contextmanager
from uuid import UUID

import psycopg
from psycopg.rows import dict_row


class DatabaseUnavailable(RuntimeError):
    pass


def get_database_url() -> str:
    url = os.getenv("STUDIO_DATABASE_URL", "").strip()

    if not url:
        raise DatabaseUnavailable(
            "Studio database is not configured."
        )

    return url


@contextmanager
def workspace_transaction(workspace_id: UUID):
    try:
        connection = psycopg.connect(
            get_database_url(),
            connect_timeout=5,
            row_factory=dict_row,
        )
    except psycopg.Error:
        raise DatabaseUnavailable(
            "Studio database is unavailable."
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
                            rolcreaterole
                        FROM pg_catalog.pg_roles
                        WHERE rolname = current_user
                        """
                    )

                    role = cursor.fetchone()

                    if (
                        not role
                        or role["role_name"] != "studio_backend"
                        or role["login_name"] != "studio_backend"
                        or role["rolsuper"]
                        or role["rolbypassrls"]
                        or role["rolcreatedb"]
                        or role["rolcreaterole"]
                    ):
                        raise DatabaseUnavailable(
                            "Unsafe database role configuration."
                        )

                    cursor.execute(
                        "SELECT set_config('studio.workspace_id', %s, true)",
                        (str(workspace_id),),
                    )

                    yield cursor

    except psycopg.Error:
        raise DatabaseUnavailable(
            "Studio database operation failed."
        ) from None
