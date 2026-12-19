CREATE FUNCTION studio.complete_workspace_storage_cleanup(
    target_job_id UUID,
    current_lease_token UUID
)
RETURNS BOOLEAN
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
    WHERE j.id = target_job_id
      AND j.status = 'processing'
      AND j.stage = 'storage_cleanup'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
    FOR UPDATE OF j;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid storage cleanup lease'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1
    FROM studio.workspaces w
    WHERE w.id = target_workspace
      AND w.lifecycle_state = 'deleting'
    FOR UPDATE OF w;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workspace unavailable'
            USING ERRCODE = '42501';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM storage.objects o
        WHERE o.bucket_id = 'studio-private'
          AND split_part(o.name, '/', 1) = target_workspace::TEXT
    ) THEN
        RETURN FALSE;
    END IF;

    UPDATE studio.workspace_deletion_jobs j
    SET stage = 'database_cleanup',
        updated_at = clock_timestamp()
    WHERE j.id = target_job_id
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Deletion lease expired'
            USING ERRCODE = '42501';
    END IF;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION
    studio.complete_workspace_storage_cleanup(UUID, UUID)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.complete_workspace_storage_cleanup(UUID, UUID)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.complete_workspace_storage_cleanup(UUID, UUID)
IS 'Advances deletion to database cleanup only when the authorized deleting workspace has no remaining storage object records.';
