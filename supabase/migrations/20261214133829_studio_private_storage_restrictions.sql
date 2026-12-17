BEGIN;

CREATE POLICY studio_private_authenticated_boundary
ON storage.objects
AS RESTRICTIVE
FOR ALL TO authenticated
USING (
    bucket_id <> 'studio-private'
    OR studio.can_access_storage_object(name)
)
WITH CHECK (
    bucket_id <> 'studio-private'
    OR studio.can_access_storage_object(name)
);

CREATE POLICY studio_private_anonymous_boundary
ON storage.objects
AS RESTRICTIVE
FOR ALL TO anon
USING (
    bucket_id <> 'studio-private'
)
WITH CHECK (
    bucket_id <> 'studio-private'
);

CREATE POLICY studio_private_no_updates
ON storage.objects
AS RESTRICTIVE
FOR UPDATE TO authenticated
USING (
    bucket_id <> 'studio-private'
)
WITH CHECK (
    bucket_id <> 'studio-private'
);

COMMIT;
