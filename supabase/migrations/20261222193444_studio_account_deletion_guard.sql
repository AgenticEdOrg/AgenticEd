-- Prevent hard deletion of an Auth account from bypassing
-- the trusted Studio workspace deletion lifecycle.
--
-- Workspace cleanup must complete before account deletion.
-- Do not cascade account deletion into private workspaces.

ALTER TABLE studio.workspaces
    DROP CONSTRAINT workspaces_owner_id_fkey,
    ADD CONSTRAINT workspaces_owner_id_fkey
        FOREIGN KEY (owner_id)
        REFERENCES auth.users(id)
        ON DELETE RESTRICT;

COMMENT ON CONSTRAINT workspaces_owner_id_fkey
ON studio.workspaces IS
    'Requires workspace removal before hard Auth account deletion.';
