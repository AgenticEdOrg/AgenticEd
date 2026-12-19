BEGIN;

CREATE FUNCTION studio.guard_saved_run_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    current_state TEXT;
BEGIN
    SELECT lifecycle_state
    INTO current_state
    FROM studio.workspaces
    WHERE id = NEW.workspace_id
    FOR SHARE;

    IF current_state IS DISTINCT FROM 'active' THEN
        RAISE EXCEPTION 'Workspace is unavailable'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION studio.guard_saved_run_lifecycle()
FROM PUBLIC, anon, authenticated, studio_backend;

CREATE TRIGGER saved_run_lifecycle_guard
BEFORE INSERT OR UPDATE
ON studio.saved_runs
FOR EACH ROW
EXECUTE FUNCTION studio.guard_saved_run_lifecycle();

COMMIT;
