BEGIN;

CREATE OR REPLACE FUNCTION studio.storage_cleanup_allowed(
    target_bucket TEXT,
    object_name TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    claims JSONB;
    target_job UUID;
    lease_token UUID;
BEGIN
    claims := auth.jwt();

    IF claims IS NULL
       OR claims->>'role' IS DISTINCT FROM
          'studio_storage_cleanup'
    THEN
        RETURN FALSE;
    END IF;

    BEGIN
        target_job :=
            (claims->>'cleanup_job_id')::UUID;

        lease_token :=
            (claims->>'cleanup_lease_token')::UUID;

    EXCEPTION
        WHEN invalid_text_representation THEN
            RETURN FALSE;
    END;

    IF target_job IS NULL OR lease_token IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN studio.can_cleanup_storage_object(
        target_bucket,
        object_name,
        target_job,
        lease_token
    );
END;
$function$;

REVOKE ALL ON FUNCTION
    studio.storage_cleanup_allowed(TEXT, TEXT)
FROM PUBLIC, anon, authenticated,
     studio_backend, studio_deletion_worker,
     studio_storage_cleanup, service_role;

CREATE POLICY studio_cleanup_select
ON storage.objects
FOR SELECT
TO studio_storage_cleanup
USING (
    studio.storage_cleanup_allowed(bucket_id, name)
);

CREATE POLICY studio_cleanup_delete
ON storage.objects
FOR DELETE
TO studio_storage_cleanup
USING (
    studio.storage_cleanup_allowed(bucket_id, name)
);

CREATE POLICY studio_cleanup_boundary
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO studio_storage_cleanup
USING (
    studio.storage_cleanup_allowed(bucket_id, name)
)
WITH CHECK (FALSE);

COMMIT;
