BEGIN;

CREATE TABLE studio.saved_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL
        REFERENCES studio.workspaces(id) ON DELETE CASCADE,
    experiment_id TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    parameters JSONB NOT NULL,
    result JSONB NOT NULL,
    evidence_type TEXT NOT NULL,
    execution_type TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT saved_runs_experiment_check
        CHECK (experiment_id = 'scores-to-probabilities'),

    CONSTRAINT saved_runs_version_check
        CHECK (schema_version = '1.0.0'),

    CONSTRAINT saved_runs_parameters_check
        CHECK (jsonb_typeof(parameters) = 'object'),

    CONSTRAINT saved_runs_result_check
        CHECK (jsonb_typeof(result) = 'object'),

    CONSTRAINT saved_runs_evidence_check
        CHECK (evidence_type = 'illustrative'),

    CONSTRAINT saved_runs_execution_check
        CHECK (execution_type = 'server'),

    CONSTRAINT saved_runs_payload_limit
        CHECK (
            octet_length(parameters::text) <= 16384
            AND octet_length(result::text) <= 16384
        )
);

CREATE INDEX saved_runs_workspace_created_idx
ON studio.saved_runs (workspace_id, created_at DESC, id);

ALTER TABLE studio.saved_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON studio.saved_runs
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON studio.saved_runs TO authenticated;

CREATE POLICY saved_runs_owner_select
ON studio.saved_runs
FOR SELECT TO authenticated
USING (
    studio.is_passwordless_session()
    AND EXISTS (
        SELECT 1
        FROM studio.workspaces w
        JOIN studio.workspace_members m
            ON m.workspace_id = w.id
        WHERE w.id = saved_runs.workspace_id
          AND w.owner_id = auth.uid()
          AND m.user_id = auth.uid()
          AND m.role = 'owner'
    )
);

COMMIT;
