CREATE FUNCTION studio.renew_workspace_deletion_lease(
    target_job_id UUID,
    current_lease_token UUID
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    renewed_expiration TIMESTAMPTZ;
BEGIN
    UPDATE studio.workspace_deletion_jobs j
    SET lease_expires_at = clock_timestamp() + INTERVAL '5 minutes',
        updated_at = clock_timestamp()
    WHERE j.id = target_job_id
      AND j.status = 'processing'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
    RETURNING j.lease_expires_at
    INTO renewed_expiration;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid or expired deletion lease'
            USING ERRCODE = '42501';
    END IF;

    RETURN renewed_expiration;
END;
$$;

REVOKE ALL ON FUNCTION
    studio.renew_workspace_deletion_lease(UUID, UUID)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.renew_workspace_deletion_lease(UUID, UUID)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.renew_workspace_deletion_lease(UUID, UUID)
IS 'Renews an active deletion lease only when the current token matches and has not expired.';
