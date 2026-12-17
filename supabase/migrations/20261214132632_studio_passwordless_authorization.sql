BEGIN;

CREATE FUNCTION studio.is_passwordless_session()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT COALESCE(
        auth.uid() IS NOT NULL
        AND auth.role() = 'authenticated'
        AND auth.jwt()->'amr' @> '[{"method":"otp"}]'::jsonb
        AND NOT (
            auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb
        ),
        FALSE
    );
$$;

REVOKE ALL ON FUNCTION studio.is_passwordless_session()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION studio.is_passwordless_session()
TO authenticated;

CREATE POLICY workspace_passwordless_required
ON studio.workspaces
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING ((SELECT studio.is_passwordless_session()));

CREATE POLICY membership_passwordless_required
ON studio.workspace_members
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING ((SELECT studio.is_passwordless_session()));

COMMIT;
