CREATE FUNCTION public.studio_request_workspace_deletion()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    caller_id UUID;
    target_workspace UUID;
    deletion_job_id UUID;
BEGIN
    caller_id := auth.uid();

    IF caller_id IS NULL
       OR studio.is_passwordless_session() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    SELECT w.id
    INTO target_workspace
    FROM studio.workspaces w
    JOIN studio.workspace_members m
      ON m.workspace_id = w.id
    WHERE w.owner_id = caller_id
      AND m.user_id = caller_id
      AND m.role = 'owner'
    FOR UPDATE OF w;

    IF target_workspace IS NULL THEN
        RAISE EXCEPTION 'Workspace unavailable'
            USING ERRCODE = '42501';
    END IF;

    UPDATE studio.workspaces
    SET lifecycle_state = 'deleting',
        deletion_requested_at = now()
    WHERE id = target_workspace
      AND lifecycle_state = 'active';

    INSERT INTO studio.workspace_deletion_jobs (
        workspace_id
    )
    VALUES (
        target_workspace
    )
    ON CONFLICT (workspace_id) DO NOTHING;

    SELECT j.id
    INTO STRICT deletion_job_id
    FROM studio.workspace_deletion_jobs j
    WHERE j.workspace_id = target_workspace;

    RETURN deletion_job_id;
END;
$$;

REVOKE ALL ON FUNCTION
    public.studio_request_workspace_deletion()
FROM PUBLIC, anon, authenticated, studio_backend;

GRANT EXECUTE ON FUNCTION
    public.studio_request_workspace_deletion()
TO authenticated;

COMMENT ON FUNCTION
    public.studio_request_workspace_deletion()
IS 'Atomically requests deletion of the authenticated passwordless users personal Studio workspace.';
