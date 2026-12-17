# ST-04 - Mock AI Gateway Implementation

## Status

Mock implementation completed and tested.
Ready for preliminary mentor review after final repository checks.

Production readiness and live provider verification remain pending.

## Approved scope

The mentor approved proceeding with the mock gateway
and requested a pull request after mock implementation.

The implementation does not enable paid provider execution,
production deployment or automatic funded fallback.

## Architecture

Studio API
  -> Verified user and workspace
  -> Authenticated gateway identity
  -> Provider capability registry
  -> Temporary credential validation
  -> Atomic budget reservation
  -> Mock provider execution
  -> Response validation
  -> Budget and token reconciliation
  -> Workspace usage reporting

## Supported capabilities

| Capability | Model | Implementation |
|---|---|---|
| Chat | mock-chat-v1 | Deterministic mock |
| Streaming | mock-chat-v1 | Buffered NDJSON mock |
| Structured output | mock-chat-v1 | Fixed-schema mock |
| Embeddings | mock-embedding-v1 | 16-dimensional hash vectors |

All capabilities support managed and BYOK mock modes.

Mock embeddings are not semantic embeddings.
Mock structured analysis is not grounded research analysis.
Buffered streaming is not native provider streaming.

## API endpoints

| Method | Endpoint |
|---|---|
| GET | /v1/capabilities |
| POST | /v1/credential-sessions |
| DELETE | /v1/credential-sessions/{session_id} |
| GET | /v1/usage |
| POST | /v1/ai/chat |
| POST | /v1/ai/stream |
| POST | /v1/ai/structured |
| POST | /v1/ai/embeddings |

All endpoints require an authenticated gateway identity
when mock execution is enabled.

User, workspace and authentication session identifiers
are derived from the backend authentication context.

## Local configuration

Mock API execution is disabled by default.

Enable explicitly in a local PowerShell session:

    $env:STUDIO_ENABLE_MOCK_AI = "1"

Existing Supabase authentication configuration is required:

- STUDIO_SUPABASE_URL
- STUDIO_SUPABASE_PUBLISHABLE_KEY

Do not commit credentials or environment files.

From services/studio/api, start the local backend:

    .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001

Use a valid local passwordless authentication token.

Disable mock API execution in the launching environment:

    Remove-Item Env:STUDIO_ENABLE_MOCK_AI -ErrorAction SilentlyContinue

Restart the backend to apply changes made in the shell.

No live AI provider credentials are required or accepted.

## Temporary BYOK credentials

Only synthetic credentials beginning with mock-test-
are accepted by the mock credential manager.

Credential sessions are bound to:

- Workspace ID
- User ID
- Authentication session ID
- Provider ID
- Expiration time

Default session lifetime: 900 seconds.
Maximum session lifetime: 3600 seconds.

Credentials are stored in process memory.
Credential metadata responses do not expose the secret.

Restarting the backend invalidates existing credential sessions.

Revocation prevents subsequent credential resolution.
It does not guarantee cancellation of already-running requests.

Multi-instance credential sharing is not implemented.

## Budget controls

The mock budget engine provides:

- Atomic reservation and reconciliation under a process-local lock.
- Independent managed and BYOK monetary accounting.
- Daily and monthly workspace and global limits.
- Workspace and global concurrency limits.
- Workspace and global request rate limits.
- Duplicate-request protection.
- Bounded reservation storage.
- Conservative handling of uncertain execution.
- Execution kill switch.
- Overrun protection that disables further execution.
- No automatic provider or funding-mode fallback.

The configured limits and prices are synthetic test values.
They are not approved production spending limits.

The budget store is process-local and is not durable.
Restarting the process resets reservations, usage and kill-switch state.

Production execution requires durable transactional accounting
and approved pricing, quotas and operational controls.

## Usage reporting

The usage endpoint separates managed and BYOK records.

Reported information includes:

- Request counts.
- Completed, pending, released and uncertain requests.
- Input and output token counts.
- Estimated and reported usage classifications.
- Unknown usage classifications.
- Reconciled synthetic costs.
- Outstanding reserved costs.

Token measurements are recorded with reconciliation.

Mock token counts are word-based estimates,
not actual provider tokenizer measurements.

Structured output currently meters the underlying mock chat,
not the additional fixed-schema analysis content.

Usage is cumulative for the current process lifetime.
Remaining quota reporting and durable historical retention
are not implemented.

## Request and response protection

AI request body limit: 256 KiB.
Credential request body limit: 8 KiB.

These limits are provisional local implementation choices.

The API rejects malformed and oversized requests,
unsupported models, invalid credential sessions
and unauthorized workspace access.

Known validation and gateway errors use sanitized responses.
Protected API responses include no-store cache controls.

Session claims are extracted after upstream authentication.
JWT decoding is not an independent signature verification mechanism.

## Test evidence

Latest full backend regression:

- 752 passed.
- 0 failed.
- 1 Starlette TestClient/httpx deprecation warning.
- Execution time: 10.00 seconds.

Backend test breakdown:

- Existing ST-03 backend tests: 331.
- Added ST-04 tests: 421.
- API integration tests: 39.
- Dedicated token accounting tests: 15.

The API and token accounting tests are included in the total.

Preliminary repository review:

- 31 Python application files compiled successfully.
- No matches in the selected credential/provider pattern scan.
- Dependency consistency check passed.
- Git tracked-diff whitespace verification passed.

Run the backend suite from services/studio/api:

    .\.venv\Scripts\python.exe -m pytest tests -q

## Outstanding verification and blockers

The following must not be represented as completed:

- Durable PostgreSQL budget and usage storage.
- Approved live managed and BYOK provider adapters.
- Production pricing and spending limits.
- Actual provider-reported token measurements.
- Live authentication verification of the new AI endpoints.
- Actual network disconnect and cancellation verification.
- Multi-instance credential and budget coordination.
- Durable usage retention and deletion integration.
- Remaining quota reporting.
- Comprehensive security review.
- Complete ST-03 migration replay and recovery verification.
- Restricted database connectivity and live saved-run recovery.
- Trusted deletion worker credential issuance.
- Physical deletion verification for deleting workspaces.
- Remaining ST-03 retention and account recovery decisions.

Most API integration tests use overridden authenticated
identities. They verify application behavior but do not
establish live Supabase integration.

The preliminary pattern scan is not a comprehensive
credential audit or security certification.

## Next eligible work

Submit the mock implementation for mentor review.

Do not enable live paid execution or begin dependent
Paper2Lab ingestion work without resolving prerequisites
and obtaining the required approvals.
