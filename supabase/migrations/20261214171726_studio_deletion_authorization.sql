BEGIN;

CREATE OR REPLACE FUNCTION public.studio_current_workspace()
RETURNS TABLE (
    workspace_id UUID,
    workspace_name TEXT,
    member_role TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT w.id, w.name, m.role
    FROM studio.workspaces w
    JOIN studio.workspace_members m
        ON m.workspace_id = w.id
    WHERE w.owner_id = (SELECT auth.uid())
      AND m.user_id = (SELECT auth.uid())
      AND m.role = 'owner'
      AND w.lifecycle_state = 'active';
$$;

CREATE OR REPLACE FUNCTION studio.can_access_storage_object(
    object_name TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT COALESCE(
        studio.is_passwordless_session()
        AND position('/' IN object_name) > 0
        AND EXISTS (
            SELECT 1
            FROM studio.workspaces w
            JOIN studio.workspace_members m
                ON m.workspace_id = w.id
            WHERE w.id::text = split_part(object_name, '/', 1)
              AND w.owner_id = auth.uid()
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
              AND w.lifecycle_state = 'active'
        ),
        FALSE
    );
$$;

CREATE POLICY workspace_active_required
ON studio.workspaces
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (lifecycle_state = 'active');

CREATE POLICY saved_runs_active_required
ON studio.saved_runs
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM studio.workspaces w
        WHERE w.id = saved_runs.workspace_id
          AND w.lifecycle_state = 'active'
    )
);

REVOKE ALL ON FUNCTION public.studio_current_workspace()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.studio_current_workspace()
TO authenticated;

REVOKE ALL ON FUNCTION studio.can_access_storage_object(TEXT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION studio.can_access_storage_object(TEXT)
TO authenticated;

COMMIT;
