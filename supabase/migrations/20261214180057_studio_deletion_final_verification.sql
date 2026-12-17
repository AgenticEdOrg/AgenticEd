CREATE FUNCTION studio.complete_workspace_deletion_verification(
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
      AND j.stage = 'verification'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
    FOR UPDATE OF j;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid verification lease'
            USING ERRCODE = '42501';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM studio.workspaces
        WHERE id = target_workspace
    ) OR EXISTS (
        SELECT 1
        FROM studio.workspace_members
        WHERE workspace_id = target_workspace
    ) OR EXISTS (
        SELECT 1
        FROM studio.saved_runs
        WHERE workspace_id = target_workspace
    ) OR EXISTS (
        SELECT 1
        FROM storage.objects o
        WHERE o.bucket_id = 'studio-private'
          AND split_part(o.name, '/', 1) = target_workspace::TEXT
    ) THEN
        RETURN FALSE;
    END IF;

    UPDATE studio.workspace_deletion_jobs j
    SET status = 'completed',
        stage = 'completed',
        completed_at = clock_timestamp(),
        updated_at = clock_timestamp(),
        lease_token = NULL,
        lease_expires_at = NULL,
        last_error_code = NULL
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
    studio.complete_workspace_deletion_verification(UUID, UUID)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.complete_workspace_deletion_verification(UUID, UUID)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.complete_workspace_deletion_verification(UUID, UUID)
IS 'Verifies removal of existing Studio database records and storage metadata before completing the database deletion job. Physical storage verification is a separate worker responsibility.';
