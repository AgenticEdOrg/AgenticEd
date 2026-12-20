BEGIN;

-- Ensure membership belongs to the actual workspace owner.
ALTER TABLE studio.workspaces
ADD CONSTRAINT workspace_id_owner_unique
UNIQUE (id, owner_id);

ALTER TABLE studio.workspace_members
ADD CONSTRAINT workspace_members_owner_fk
FOREIGN KEY (workspace_id, user_id)
REFERENCES studio.workspaces (id, owner_id)
ON DELETE CASCADE;

-- Provision a personal workspace for each new Auth user.
CREATE FUNCTION studio.provision_personal_workspace()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    personal_workspace_id UUID;
BEGIN
    INSERT INTO studio.workspaces (owner_id)
    VALUES (NEW.id)
    ON CONFLICT (owner_id) DO NOTHING;

    SELECT id
    INTO STRICT personal_workspace_id
    FROM studio.workspaces
    WHERE owner_id = NEW.id;

    INSERT INTO studio.workspace_members (
        workspace_id,
        user_id,
        role
    )
    VALUES (
        personal_workspace_id,
        NEW.id,
        'owner'
    )
    ON CONFLICT (workspace_id, user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- Prevent direct execution by application users.
REVOKE ALL ON FUNCTION
studio.provision_personal_workspace()
FROM PUBLIC, anon, authenticated;

-- Automatically provision workspaces for new users.
CREATE TRIGGER studio_on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION studio.provision_personal_workspace();

-- Provision workspaces for existing Auth users.
INSERT INTO studio.workspaces (owner_id)
SELECT id FROM auth.users
ON CONFLICT (owner_id) DO NOTHING;

-- Ensure existing owners have membership records.
INSERT INTO studio.workspace_members (
    workspace_id,
    user_id,
    role
)
SELECT id, owner_id, 'owner'
FROM studio.workspaces
ON CONFLICT (workspace_id, user_id) DO NOTHING;

COMMIT;
