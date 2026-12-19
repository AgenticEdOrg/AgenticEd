CREATE ROLE studio_deletion_worker
    NOLOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOINHERIT
    NOREPLICATION
    NOBYPASSRLS;

GRANT USAGE ON SCHEMA studio
TO studio_deletion_worker;

REVOKE ALL ON TABLE
    studio.workspaces,
    studio.workspace_members,
    studio.saved_runs,
    studio.retention_policies,
    studio.workspace_deletion_jobs
FROM studio_deletion_worker;

COMMENT ON ROLE studio_deletion_worker IS
'Restricted Studio deletion worker. Access through explicitly authorized functions only.';
