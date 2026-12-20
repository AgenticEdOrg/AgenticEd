CREATE FUNCTION studio.can_cleanup_storage_object(
    target_bucket TEXT,
    object_name TEXT,
    target_job_id UUID,
    current_lease_token UUID
)
RETURNS BOOLEAN
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT COALESCE(
        target_bucket = 'studio-private'
        AND position('/' IN object_name) > 0
        AND EXISTS (
            SELECT 1
            FROM studio.workspace_deletion_jobs j
            JOIN studio.workspaces w
              ON w.id = j.workspace_id
            WHERE j.id = target_job_id
              AND j.lease_token = current_lease_token
              AND j.status = 'processing'
              AND j.stage = 'storage_cleanup'
              AND j.lease_expires_at > clock_timestamp()
              AND w.lifecycle_state = 'deleting'
              AND w.id::TEXT = split_part(
                  object_name, '/', 1
              )
        ),
        FALSE
    );
$function$;

REVOKE ALL ON FUNCTION
    studio.can_cleanup_storage_object(
        TEXT, TEXT, UUID, UUID
    )
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker,
     studio_storage_cleanup, service_role;

COMMENT ON FUNCTION
    studio.can_cleanup_storage_object(
        TEXT, TEXT, UUID, UUID
    )
IS 'Internal lease-scoped storage authorization predicate. Does not delete objects or authorize external operations by itself.';
