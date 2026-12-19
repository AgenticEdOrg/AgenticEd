BEGIN;

CREATE FUNCTION studio.guard_storage_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    target_workspace UUID;
    current_state TEXT;
BEGIN
    IF NEW.bucket_id IS DISTINCT FROM 'studio-private' THEN
        RETURN NEW;
    END IF;

    IF position('/' IN NEW.name) = 0 THEN
        RAISE EXCEPTION 'Invalid workspace storage path'
            USING ERRCODE = '23514';
    END IF;

    BEGIN
        target_workspace := split_part(NEW.name, '/', 1)::UUID;
    EXCEPTION
        WHEN invalid_text_representation THEN
            RAISE EXCEPTION 'Invalid workspace storage path'
                USING ERRCODE = '23514';
    END;

    SELECT lifecycle_state
    INTO current_state
    FROM studio.workspaces
    WHERE id = target_workspace
    FOR SHARE;

    IF current_state IS DISTINCT FROM 'active' THEN
        RAISE EXCEPTION 'Workspace is unavailable'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION studio.guard_storage_lifecycle()
FROM PUBLIC, anon, authenticated, studio_backend;

CREATE TRIGGER studio_storage_lifecycle_guard
BEFORE INSERT OR UPDATE OF bucket_id, name
ON storage.objects
FOR EACH ROW
EXECUTE FUNCTION studio.guard_storage_lifecycle();

COMMIT;
