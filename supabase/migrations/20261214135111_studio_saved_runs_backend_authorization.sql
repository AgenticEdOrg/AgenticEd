BEGIN;

CREATE ROLE studio_backend
    NOLOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOINHERIT
    NOBYPASSRLS;

GRANT USAGE ON SCHEMA studio TO studio_backend;

GRANT SELECT, INSERT, DELETE
ON studio.saved_runs TO studio_backend;

CREATE POLICY saved_runs_backend_boundary
ON studio.saved_runs
FOR ALL TO studio_backend
USING (
    workspace_id::text =
    current_setting('studio.workspace_id', true)
)
WITH CHECK (
    workspace_id::text =
    current_setting('studio.workspace_id', true)
);

COMMIT;
