CREATE FUNCTION studio.fail_workspace_deletion_job(
    target_job_id UUID,
    current_lease_token UUID,
    error_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    retry_allowed BOOLEAN;
BEGIN
    IF error_code IS NULL OR error_code NOT IN (
        'storage_cleanup_failed',
        'database_cleanup_failed',
        'verification_failed',
        'worker_timeout',
        'temporary_unavailable'
    ) THEN
        RAISE EXCEPTION 'Invalid deletion error code'
            USING ERRCODE = '22023';
    END IF;

    UPDATE studio.workspace_deletion_jobs j
    SET status = 'failed',
        lease_token = NULL,
        lease_expires_at = NULL,
        updated_at = clock_timestamp(),
        last_error_code = CASE
            WHEN j.attempt_count >= 5
                THEN 'attempt_limit_reached'
            ELSE error_code
        END,
        next_attempt_at = clock_timestamp() +
            CASE j.attempt_count
                WHEN 1 THEN INTERVAL '30 seconds'
                WHEN 2 THEN INTERVAL '1 minute'
                WHEN 3 THEN INTERVAL '2 minutes'
                WHEN 4 THEN INTERVAL '4 minutes'
                ELSE INTERVAL '0 seconds'
            END
    WHERE j.id = target_job_id
      AND j.status = 'processing'
      AND j.lease_token = current_lease_token
      AND j.lease_expires_at > clock_timestamp()
    RETURNING j.attempt_count < 5
    INTO retry_allowed;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid or expired deletion lease'
            USING ERRCODE = '42501';
    END IF;

    RETURN retry_allowed;
END;
$$;

REVOKE ALL ON FUNCTION
    studio.fail_workspace_deletion_job(UUID, UUID, TEXT)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker;

GRANT EXECUTE ON FUNCTION
    studio.fail_workspace_deletion_job(UUID, UUID, TEXT)
TO studio_deletion_worker;

COMMENT ON FUNCTION
    studio.fail_workspace_deletion_job(UUID, UUID, TEXT)
IS 'Records sanitized deletion failures and schedules bounded retries using a valid lease.';
