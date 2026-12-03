# Studio verification layout

- `unit/`: independent math fixtures, schemas and seed reproducibility.
- `integration/`: API, tenant isolation, storage/jobs and mocked provider failures.
- `e2e/`: Playwright lab journeys and existing-site regressions.
- `fixtures/`: reviewed small datasets, expected outputs and safe document samples.

ST-01 supplies Node integration checks and Playwright desktop/mobile coverage;
see [commands and isolation](../../docs/studio/TESTING.md). Subsequent tasks supply meaningful tests for
real behavior. No tests have been added merely to assert that directories exist.
Default tests must not invoke paid providers, production databases or inherited
chatbot tests that require live credentials. Do not commit private research data.
