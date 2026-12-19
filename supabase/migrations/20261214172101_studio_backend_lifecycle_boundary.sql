BEGIN;

CREATE FUNCTION studio.backend_workspace_is_active(
    target_workspace UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        target_workspace::text =
            current_setting('studio.workspace_id', true)
        AND EXISTS (
            SELECT 1
            FROM studio.workspaces w
            WHERE w.id = target_workspace
              AND w.lifecycle_state = 'active'
        ),
        FALSE
    );
$$;

REVOKE ALL ON FUNCTION
studio.backend_workspace_is_active(UUID)
FROM PUBLIC, anon, authenticated, studio_backend;

GRANT EXECUTE ON FUNCTION
studio.backend_workspace_is_active(UUID)
TO studio_backend;

CREATE POLICY saved_runs_backend_active_required
ON studio.saved_runs
AS RESTRICTIVE
FOR ALL
TO studio_backend
USING (
    studio.backend_workspace_is_active(workspace_id)
)
WITH CHECK (
    studio.backend_workspace_is_active(workspace_id)
);

COMMIT;
