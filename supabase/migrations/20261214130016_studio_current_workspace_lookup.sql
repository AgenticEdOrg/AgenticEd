BEGIN;

-- Return only the authenticated user's personal workspace.
CREATE FUNCTION public.studio_current_workspace()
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
    SELECT
        w.id,
        w.name,
        m.role
    FROM studio.workspaces AS w
    INNER JOIN studio.workspace_members AS m
        ON m.workspace_id = w.id
    WHERE w.owner_id = (SELECT auth.uid())
      AND m.user_id = (SELECT auth.uid())
      AND m.role = 'owner';
$$;

-- Restrict function execution.
REVOKE ALL ON FUNCTION
public.studio_current_workspace()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.studio_current_workspace()
TO authenticated;

COMMIT;
