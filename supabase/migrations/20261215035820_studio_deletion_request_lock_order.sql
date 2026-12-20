CREATE OR REPLACE FUNCTION public.studio_request_workspace_deletion()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    caller_id UUID;
    target_workspace UUID;
    workspace_state TEXT;
    deletion_job_id UUID;
BEGIN
    caller_id := auth.uid();

    IF caller_id IS NULL
       OR studio.is_passwordless_session() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied'
            USING ERRCODE = '42501';
    END IF;

    SELECT w.id, w.lifecycle_state
    INTO target_workspace, workspace_state
    FROM studio.workspaces w
    JOIN studio.workspace_members m
      ON m.workspace_id = w.id
    WHERE w.owner_id = caller_id
      AND m.user_id = caller_id
      AND m.role = 'owner'
    FOR UPDATE OF w;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workspace unavailable'
            USING ERRCODE = '42501';
    END IF;

    IF workspace_state = 'deleting' THEN
        SELECT j.id
        INTO STRICT deletion_job_id
        FROM studio.workspace_deletion_jobs j
        WHERE j.workspace_id = target_workspace;

        RETURN deletion_job_id;
    END IF;

    IF workspace_state <> 'active' THEN
        RAISE EXCEPTION 'Workspace unavailable'
            USING ERRCODE = '42501';
    END IF;

    UPDATE studio.workspaces
    SET lifecycle_state = 'deleting',
        deletion_requested_at = clock_timestamp()
    WHERE id = target_workspace;

    INSERT INTO studio.workspace_deletion_jobs (
        workspace_id
    )
    VALUES (
        target_workspace
    )
    RETURNING id INTO deletion_job_id;

    RETURN deletion_job_id;
END;
$function$;

REVOKE ALL ON FUNCTION
    public.studio_request_workspace_deletion()
FROM PUBLIC, anon, studio_backend,
     studio_deletion_worker, studio_storage_cleanup,
     service_role;

GRANT EXECUTE ON FUNCTION
    public.studio_request_workspace_deletion()
TO authenticated;
