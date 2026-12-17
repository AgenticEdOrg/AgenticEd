CREATE ROLE studio_storage_cleanup
    NOLOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOINHERIT
    NOREPLICATION
    NOBYPASSRLS;

COMMENT ON ROLE studio_storage_cleanup IS
    'Reserved for lease-scoped Studio storage cleanup. No login or storage permissions until authorization is configured.';
