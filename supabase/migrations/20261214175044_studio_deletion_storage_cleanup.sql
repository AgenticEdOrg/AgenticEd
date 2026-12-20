CREATE FUNCTION studio.list_workspace_deletion_objects(
    target_job_id UUID,
    current_lease_token UUID
)
RETURNS TABLE (
    bucket_id TEXT,
    object_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    target_workspace UUID;
BEGIN
    SELECT j.workspace_id
    INTO target_workspace
    FROM studio.workspace_deletion_jobs j
    JOIN studio.workspaces w
      ON w.id = j.workspace_id
    WHERE j.id = target_job_id
      AND j.status = 'processing'
      AND j.stage = 'storage_cleanup'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
      AND w.lifecycle_state = 'deleting'
    FOR SHARE OF j;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid storage cleanup lease'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT o.bucket_id::TEXT, o.name::TEXT
    FROM storage.objects o
    WHERE o.bucket_id = 'studio-private'
      AND split_part(o.name, '/', 1) = target_workspace::TEXT
    ORDER BY o.name
    LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION
    studio.list_workspace_deletion_objects(UUID, UUID)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.list_workspace_deletion_objects(UUID, UUID)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.list_workspace_deletion_objects(UUID, UUID)
IS 'Lists a bounded batch of private workspace objects for an authorized deletion job.';
