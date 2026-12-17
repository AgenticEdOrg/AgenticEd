from uuid import UUID

import psycopg
from pydantic import ValidationError
from psycopg.types.json import Jsonb

from .database import DatabaseUnavailable, workspace_transaction
from .experiment_execution import execute_experiment
from .run_schemas import CreateSavedRun, SavedRun, SavedRunList


def create_saved_run(
    workspace_id: UUID,
    request: CreateSavedRun,
) -> SavedRun:

    output = execute_experiment(request)

    try:
        with workspace_transaction(workspace_id) as cursor:
            cursor.execute(
                """
                INSERT INTO studio.saved_runs (
                    workspace_id,
                    experiment_id,
                    schema_version,
                    parameters,
                    result,
                    evidence_type,
                    execution_type
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (
                    workspace_id,
                    output["experiment_id"],
                    output["schema_version"],
                    Jsonb(output["parameters"]),
                    Jsonb(output["result"]),
                    output["evidence_type"],
                    output["execution_type"],
                ),
            )

            return SavedRun.model_validate(cursor.fetchone())

    except (psycopg.Error, ValidationError):
        raise DatabaseUnavailable(
            "Unable to save experiment run."
        ) from None


def list_saved_runs(
    workspace_id: UUID,
    limit: int = 20,
    offset: int = 0,
) -> SavedRunList:

    if not 1 <= limit <= 100 or not 0 <= offset <= 10000:
        raise ValueError("Invalid pagination.")

    try:
        with workspace_transaction(workspace_id) as cursor:
            cursor.execute(
                """
                SELECT *
                FROM studio.saved_runs
                WHERE workspace_id = %s
                ORDER BY created_at DESC, id DESC
                LIMIT %s OFFSET %s
                """,
                (workspace_id, limit, offset),
            )

            return SavedRunList(
                items=[
                    SavedRun.model_validate(row)
                    for row in cursor.fetchall()
                ],
                limit=limit,
                offset=offset,
            )

    except (psycopg.Error, ValidationError):
        raise DatabaseUnavailable(
            "Unable to list saved runs."
        ) from None


def get_saved_run(
    workspace_id: UUID,
    run_id: UUID,
) -> SavedRun | None:

    try:
        with workspace_transaction(workspace_id) as cursor:
            cursor.execute(
                """
                SELECT *
                FROM studio.saved_runs
                WHERE workspace_id = %s AND id = %s
                """,
                (workspace_id, run_id),
            )

            row = cursor.fetchone()

            return SavedRun.model_validate(row) if row else None

    except (psycopg.Error, ValidationError):
        raise DatabaseUnavailable(
            "Unable to retrieve saved run."
        ) from None


def delete_saved_run(
    workspace_id: UUID,
    run_id: UUID,
) -> bool:

    try:
        with workspace_transaction(workspace_id) as cursor:
            cursor.execute(
                """
                DELETE FROM studio.saved_runs
                WHERE workspace_id = %s AND id = %s
                RETURNING id
                """,
                (workspace_id, run_id),
            )

            return cursor.fetchone() is not None

    except psycopg.Error:
        raise DatabaseUnavailable(
            "Unable to delete saved run."
        ) from None
