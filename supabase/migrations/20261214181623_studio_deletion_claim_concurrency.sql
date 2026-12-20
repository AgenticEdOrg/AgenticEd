CREATE OR REPLACE FUNCTION studio.claim_workspace_deletion_job()
RETURNS TABLE (
    job_id UUID,
    workspace_id UUID,
    stage TEXT,
    attempt_count INTEGER,
    lease_token UUID,
    lease_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    WITH exhausted AS (
        SELECT j.id
        FROM studio.workspace_deletion_jobs j
        WHERE j.status = 'processing'
          AND j.lease_expires_at <= clock_timestamp()
          AND j.attempt_count >= 5
        ORDER BY j.lease_expires_at, j.id
        FOR UPDATE OF j SKIP LOCKED
        LIMIT 100
    )
    UPDATE studio.workspace_deletion_jobs j
    SET status = 'failed',
        lease_token = NULL,
        lease_expires_at = NULL,
        updated_at = clock_timestamp(),
        last_error_code = 'attempt_limit_reached'
    FROM exhausted e
    WHERE j.id = e.id;

    RETURN QUERY
    WITH candidate AS (
        SELECT j.id
        FROM studio.workspace_deletion_jobs j
        WHERE j.attempt_count < 5
          AND (
              (
                  j.status IN ('pending', 'failed')
                  AND j.next_attempt_at <= clock_timestamp()
              )
              OR (
                  j.status = 'processing'
                  AND j.lease_expires_at <= clock_timestamp()
              )
          )
        ORDER BY j.next_attempt_at, j.requested_at, j.id
        FOR UPDATE OF j SKIP LOCKED
        LIMIT 1
    )
    UPDATE studio.workspace_deletion_jobs j
    SET status = 'processing',
        attempt_count = j.attempt_count + 1,
        lease_token = gen_random_uuid(),
        lease_expires_at =
            clock_timestamp() + INTERVAL '5 minutes',
        updated_at = clock_timestamp(),
        last_error_code = NULL
    FROM candidate c
    WHERE j.id = c.id
    RETURNING
        j.id,
        j.workspace_id,
        j.stage,
        j.attempt_count,
        j.lease_token,
        j.lease_expires_at;
END;
$function$;

REVOKE ALL ON FUNCTION
    studio.claim_workspace_deletion_job()
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_storage_cleanup,
     service_role;

GRANT EXECUTE ON FUNCTION
    studio.claim_workspace_deletion_job()
TO studio_deletion_worker;
