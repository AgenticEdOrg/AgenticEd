BEGIN;

-- Enable pgvector for future embedding storage.
CREATE EXTENSION IF NOT EXISTS vector
WITH SCHEMA extensions;

-- Independent Studio schema.
CREATE SCHEMA IF NOT EXISTS studio;

REVOKE ALL ON SCHEMA studio FROM PUBLIC;
REVOKE ALL ON SCHEMA studio FROM anon;

GRANT USAGE ON SCHEMA studio TO authenticated;

-- One personal workspace per authenticated user.
CREATE TABLE studio.workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL UNIQUE
        REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Personal Workspace',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Workspace membership.
CREATE TABLE studio.workspace_members (
    workspace_id UUID NOT NULL
        REFERENCES studio.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner'
        CHECK (role = 'owner'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);

-- Enable tenant isolation.
ALTER TABLE studio.workspaces
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE studio.workspace_members
    ENABLE ROW LEVEL SECURITY;

-- Users can read only their own workspace.
CREATE POLICY workspace_owner_select
ON studio.workspaces
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- Users can read only their own membership.
CREATE POLICY membership_owner_select
ON studio.workspace_members
FOR SELECT TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM studio.workspaces w
        WHERE w.id = workspace_id
          AND w.owner_id = (SELECT auth.uid())
    )
);

-- Explicit read-only permissions.
REVOKE ALL ON ALL TABLES IN SCHEMA studio
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON studio.workspaces
TO authenticated;

GRANT SELECT ON studio.workspace_members
TO authenticated;

COMMIT;
