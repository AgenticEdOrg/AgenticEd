BEGIN;

CREATE ROLE studio_cleanup_issuer
    NOLOGIN
    NOINHERIT
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION
    NOBYPASSRLS;

GRANT USAGE ON SCHEMA studio
TO studio_cleanup_issuer;

CREATE FUNCTION studio.validate_cleanup_issuer_lease(
    target_job_id UUID,
    target_workspace_id UUID,
    current_lease_token UUID
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    valid_until TIMESTAMPTZ;
BEGIN
    IF target_job_id IS NULL
       OR target_workspace_id IS NULL
       OR current_lease_token IS NULL THEN
        RAISE EXCEPTION 'Invalid cleanup authorization'
            USING ERRCODE = '42501';
    END IF;

    SELECT j.lease_expires_at
    INTO valid_until
    FROM studio.workspace_deletion_jobs j
    JOIN studio.workspaces w
      ON w.id = j.workspace_id
    WHERE j.id = target_job_id
      AND j.workspace_id = target_workspace_id
      AND j.lease_token = current_lease_token
      AND j.status = 'processing'
      AND j.stage = 'storage_cleanup'
      AND j.lease_expires_at > clock_timestamp()
      AND w.lifecycle_state = 'deleting'
    FOR SHARE OF j;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid cleanup authorization'
            USING ERRCODE = '42501';
    END IF;

    RETURN valid_until;
END;
$function$;

REVOKE ALL ON FUNCTION
    studio.validate_cleanup_issuer_lease(UUID, UUID, UUID)
FROM PUBLIC, anon, authenticated, service_role,
     studio_backend, studio_deletion_worker,
     studio_storage_cleanup;

GRANT EXECUTE ON FUNCTION
    studio.validate_cleanup_issuer_lease(UUID, UUID, UUID)
TO studio_cleanup_issuer;

COMMENT ON ROLE studio_cleanup_issuer IS
    'Restricted identity for trusted cleanup lease validation.';

COMMENT ON FUNCTION
    studio.validate_cleanup_issuer_lease(UUID, UUID, UUID)
IS
    'Validates an active storage cleanup lease and returns its expiration.';

COMMIT;
