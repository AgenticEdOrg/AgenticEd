CREATE FUNCTION studio.complete_workspace_database_cleanup(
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
      AND j.stage = 'database_cleanup'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
    FOR UPDATE OF j;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid database cleanup lease'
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

    IF NOT EXISTS (
        SELECT 1
        FROM studio.workspace_deletion_jobs j
        WHERE j.id = target_job_id
          AND j.lease_token = current_lease_token
          AND j.lease_expires_at > clock_timestamp()
    ) THEN
        RAISE EXCEPTION 'Deletion lease expired'
            USING ERRCODE = '42501';
    END IF;

    DELETE FROM studio.workspaces
    WHERE id = target_workspace
      AND lifecycle_state = 'deleting';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workspace cleanup failed';
    END IF;

    IF EXISTS (
        SELECT 1 FROM studio.saved_runs
        WHERE workspace_id = target_workspace
    ) OR EXISTS (
        SELECT 1 FROM studio.workspace_members
        WHERE workspace_id = target_workspace
    ) THEN
        RAISE EXCEPTION 'Dependent records remain';
    END IF;

    UPDATE studio.workspace_deletion_jobs j
    SET stage = 'verification',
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
    studio.complete_workspace_database_cleanup(UUID, UUID)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.complete_workspace_database_cleanup(UUID, UUID)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.complete_workspace_database_cleanup(UUID, UUID)
IS 'Removes the targeted deleting Studio workspace and its dependent records, preserves shared authentication accounts, and advances the deletion job to verification.';
