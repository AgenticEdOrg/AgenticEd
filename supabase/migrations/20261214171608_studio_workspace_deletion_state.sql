BEGIN;

ALTER TABLE studio.workspaces
ADD COLUMN lifecycle_state TEXT NOT NULL DEFAULT 'active',
ADD COLUMN deletion_requested_at TIMESTAMPTZ;

ALTER TABLE studio.workspaces
ADD CONSTRAINT workspace_lifecycle_state_check
CHECK (
    lifecycle_state IN ('active', 'deleting')
);

ALTER TABLE studio.workspaces
ADD CONSTRAINT workspace_deletion_timestamp_check
CHECK (
    (
        lifecycle_state = 'active'
        AND deletion_requested_at IS NULL
    )
    OR
    (
        lifecycle_state = 'deleting'
        AND deletion_requested_at IS NOT NULL
    )
);

CREATE INDEX studio_workspaces_pending_deletion_idx
ON studio.workspaces (deletion_requested_at)
WHERE lifecycle_state = 'deleting';

COMMENT ON COLUMN studio.workspaces.lifecycle_state IS
'Persistent workspace lifecycle state for recoverable deletion.';

COMMENT ON COLUMN studio.workspaces.deletion_requested_at IS
'Timestamp when workspace deletion was requested.';

COMMIT;
