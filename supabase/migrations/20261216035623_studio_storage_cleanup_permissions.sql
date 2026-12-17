BEGIN;

GRANT USAGE ON SCHEMA storage, studio
TO studio_storage_cleanup;

GRANT SELECT, DELETE ON storage.objects
TO studio_storage_cleanup;

GRANT EXECUTE ON FUNCTION
    studio.storage_cleanup_allowed(TEXT, TEXT)
TO studio_storage_cleanup;

REVOKE INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER
ON storage.objects
FROM studio_storage_cleanup;

COMMENT ON ROLE studio_storage_cleanup IS
'Restricted storage cleanup role. Access is limited by workspace deletion job and active lease policies. Direct login and gateway membership remain disabled pending integration verification.';

COMMIT;
