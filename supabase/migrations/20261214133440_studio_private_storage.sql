BEGIN;

INSERT INTO storage.buckets (id, name, public)
VALUES ('studio-private', 'studio-private', false);

CREATE FUNCTION studio.can_access_storage_object(object_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT COALESCE(
        studio.is_passwordless_session()
        AND position('/' IN object_name) > 0
        AND EXISTS (
            SELECT 1
            FROM studio.workspaces w
            JOIN studio.workspace_members m
                ON m.workspace_id = w.id
            WHERE w.id::text = split_part(object_name, '/', 1)
              AND w.owner_id = auth.uid()
              AND m.user_id = auth.uid()
              AND m.role = 'owner'
        ),
        FALSE
    );
$$;

REVOKE ALL ON FUNCTION studio.can_access_storage_object(TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION studio.can_access_storage_object(TEXT)
TO authenticated;

CREATE POLICY studio_private_select
ON storage.objects
FOR SELECT TO authenticated
USING (
    bucket_id = 'studio-private'
    AND studio.can_access_storage_object(name)
);

CREATE POLICY studio_private_insert
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'studio-private'
    AND studio.can_access_storage_object(name)
);

CREATE POLICY studio_private_delete
ON storage.objects
FOR DELETE TO authenticated
USING (
    bucket_id = 'studio-private'
    AND studio.can_access_storage_object(name)
);

COMMIT;
