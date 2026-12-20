BEGIN;

CREATE TABLE studio.retention_policies (
    data_category TEXT PRIMARY KEY,
    retention_period INTERVAL,
    delete_on_user_request BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT valid_retention_category CHECK (
        data_category IN (
            'user_data',
            'application_logs',
            'usage_records',
            'backups'
        )
    ),

    CONSTRAINT valid_retention_period CHECK (
        retention_period IS NULL
        OR retention_period > INTERVAL '0 days'
    )
);

INSERT INTO studio.retention_policies (
    data_category,
    retention_period,
    delete_on_user_request
)
VALUES
    ('user_data', NULL, true),
    ('application_logs', INTERVAL '30 days', true),
    ('usage_records', INTERVAL '12 months', true),
    ('backups', INTERVAL '30 days', true);

ALTER TABLE studio.retention_policies
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON studio.retention_policies
FROM PUBLIC, anon, authenticated, studio_backend;

COMMENT ON TABLE studio.retention_policies IS
'Approved Studio retention contracts. Policy metadata only; cleanup enforcement requires separate implementation.';

COMMIT;
