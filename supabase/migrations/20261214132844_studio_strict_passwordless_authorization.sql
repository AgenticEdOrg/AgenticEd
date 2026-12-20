BEGIN;

CREATE OR REPLACE FUNCTION studio.is_passwordless_session()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT COALESCE(
        auth.uid() IS NOT NULL
        AND auth.role() = 'authenticated'
        AND CASE
            WHEN jsonb_typeof(auth.jwt()->'amr') = 'array'
            THEN
                jsonb_array_length(auth.jwt()->'amr') > 0
                AND NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(
                        auth.jwt()->'amr'
                    ) AS entry(value)
                    WHERE jsonb_typeof(entry.value)
                        IS DISTINCT FROM 'object'
                    OR entry.value->>'method'
                        IS DISTINCT FROM 'otp'
                )
            ELSE FALSE
        END,
        FALSE
    );
$$;

REVOKE ALL ON FUNCTION studio.is_passwordless_session()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION studio.is_passwordless_session()
TO authenticated;

COMMIT;
