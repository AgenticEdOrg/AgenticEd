CREATE TABLE studio.workspace_deletion_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    workspace_id UUID NOT NULL UNIQUE,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'processing',
                'failed',
                'completed'
            )
        ),

    stage TEXT NOT NULL DEFAULT 'storage_cleanup'
        CHECK (
            stage IN (
                'storage_cleanup',
                'database_cleanup',
                'verification',
                'completed'
            )
        ),

    attempt_count INTEGER NOT NULL DEFAULT 0
        CHECK (attempt_count >= 0),

    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    lease_expires_at TIMESTAMPTZ,

    lease_token UUID,

    completed_at TIMESTAMPTZ,

    last_error_code TEXT
        CHECK (
            last_error_code IS NULL
            OR char_length(last_error_code) <= 100
        ),

    CONSTRAINT workspace_deletion_completion_check
        CHECK (
            (
                status = 'completed'
                AND stage = 'completed'
                AND completed_at IS NOT NULL
            )
            OR
            (
                status <> 'completed'
                AND stage <> 'completed'
                AND completed_at IS NULL
            )
        ),

    CONSTRAINT workspace_deletion_lease_check
        CHECK (
            (
                status = 'processing'
                AND lease_token IS NOT NULL
                AND lease_expires_at IS NOT NULL
            )
            OR
            (
                status <> 'processing'
                AND lease_token IS NULL
                AND lease_expires_at IS NULL
            )
        )
);

CREATE INDEX workspace_deletion_pending_idx
ON studio.workspace_deletion_jobs (next_attempt_at)
WHERE status IN ('pending', 'failed');

CREATE INDEX workspace_deletion_lease_idx
ON studio.workspace_deletion_jobs (lease_expires_at)
WHERE status = 'processing';

ALTER TABLE studio.workspace_deletion_jobs
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON studio.workspace_deletion_jobs
FROM PUBLIC, anon, authenticated, studio_backend;

COMMENT ON TABLE studio.workspace_deletion_jobs IS
'Internal durable workspace deletion jobs with retry and lease tracking.';

COMMENT ON COLUMN studio.workspace_deletion_jobs.workspace_id IS
'Workspace identifier retained during cleanup verification without cascading job deletion.';

COMMENT ON COLUMN studio.workspace_deletion_jobs.last_error_code IS
'Sanitized machine-readable error code only. Never store secrets or raw exception details.';
