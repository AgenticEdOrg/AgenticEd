# Shared architecture and delivery plan

Status: ST-01 and ST-02 authorized and executed; later tasks require their own instruction.
See [plan index](README.md) and [architecture decisions](ARCHITECTURE_DECISIONS.md).

## Executable tasks

Follow the [execution protocol](README.md#how-to-execute-a-numbered-task).
Every card includes implementation, tests, documentation and tracker evidence.

### Task 1 — Confirm architecture and establish regression baseline (ST-01)

- Prerequisites: maintainer approval of the proposed shared architecture; no
  credentials or infrastructure required.
- Work: inspect current routes, scripts, publishing and chatbot integration;
  resolve source-document ownership; record build/backend decisions with reasons;
  inventory protected routes/storage keys and current defects; establish local
  static preview and offline regression checks for navigation, search, metrics
  mocks, chatbot presence, lessons and certificate links.
- Deliverables: reviewed architecture decisions and route inventory under
  docs/studio, minimal test/preview tooling and documented commands. Do not change
  legacy behavior or install the entire proposed application stack yet.
- Checks: run the baseline against existing pages, including desktop/mobile
  navigation and search/metrics overlap; stub external requests. Separate existing
  failures from new failures.
- Done: baseline is repeatable; source/build ownership and backend decision are
  recorded or explicitly blocked. Existing deployment remains unchanged.

### Task 2 — Implement the shared Studio foundation (ST-02)

- Prerequisites: ST-01 complete and build/route decisions approved.
- Work: create the Studio-only frontend build, static entry routes, scoped brand
  tokens/themes, keyboard navigation, registry and parameter/result schemas;
  implement reusable controls, matrix/table and evidence/reference panels as
  required by one small real deterministic example. Keep legacy pages intact.
- Deliverables: apps/studio, required shared packages, focused tests, build/preview
  instructions and a local artifact demonstrating the real example calculation.
- Checks: build/type/schema/unit checks; Playwright direct route refresh, keyboard,
  mobile and missing-API behavior; rerun legacy baseline. No root SPA fallback.
- Done: all lab entry routes exist without false claims of completed features;
  example computes validated results; no credentials needed; output is isolated.

### Task 3 — Implement private identity and persistence (ST-03)

- Prerequisites: ST-01 backend decision; ST-02; approved personal-workspace and
  retention contracts. Use local services/mocks, not production migrations.
- Work: authenticated session handling, membership authorization, private schema,
  storage boundaries, saved-run contracts, account recovery/deletion integration
  and local migration fixtures. Scope private retrieval/cache keys by workspace.
- Deliverables: backend modules, migrations, API schemas and isolation tests.
- Checks: expired/invalid sessions, cross-tenant IDs and storage access, local
  migration/rollback, deletion and saved-run validation. Public labs stay usable.
- Done: two test users cannot access each other's records/artifacts; sessions and
  deletion behave as documented. Production activation remains separate.

### Task 4 — Implement the shared AI gateway and budgets (ST-04)

- Prerequisites: ST-03; selected provider interfaces and explicit budget policy.
- Work: approved provider adapters with mocks, capabilities, managed/BYOK modes,
  temporary credential sessions, streaming, bounded retries/cancellation, atomic
  reservations/reconciliation, rate/concurrency caps, usage view and kill switch.
- Deliverables: gateway, contracts, local configuration and operating instructions.
- Checks: simultaneous quota requests, duplicate idempotency keys, provider timeout,
  malformed output, disconnect, revoked/expired BYOK, unavailable budget store,
  redaction and no funded fallback. No live paid requests.
- Done: enforced limits and isolation have test evidence; usage distinguishes
  reported/estimated counts and funded/BYOK; restart/scale secret behavior documented.

### Task 5 — Qualify the integrated product for release (ST-05)

- Prerequisites: CL-06, IL-06 and PL-06 implemented with required reviews; approved
  operating workload, service targets, retention and deployment design.
- Work: integrate all cross-lab journeys, audit accessibility/security/performance,
  run representative load with mocks, validate backups/restore and rollback in
  local/staging environments, finalize operator and deployment runbooks.
- Deliverables: release evidence, known limitations and reviewable deployment plan.
- Checks: full legacy/product E2E, tenant/SSRF/budget tests, scientific/grounding
  reports, supported device measurements and recovery drill.
- Done: release criteria have evidence and unresolved blockers are visible. Stop
  before publication; deployment and paid infrastructure need explicit approval.

## Repository decision and rationale

Keep ConceptLab, InferenceLab and Paper2Lab in **AgenticEd**, with separate modules
and shared packages. Do not create three new repositories. The workspace root is
not a Git repository; `AgenticEd/` and `Certifications/` are separate repositories.
Leave the certification repository and its publishing arrangement intact.

One repository enables atomic changes to shared schemas, navigation and research
links, one regression suite, and fewer duplicate gateways or UI components.
Repository boundaries do not provide tenant isolation; authorization does.
Frontend, API and worker can deploy independently from the same repository.

Reconsider a split only if an independent team needs separate access, release
ownership or scaling. Extract a stable service/package with versioned contracts
then; avoid three copies of core functionality now.

## Current architecture and reuse

The Academy uses static HTML/CSS/JavaScript, browser-local course progress,
Supabase metrics/certifications, and a GitHub Pages publishing arrangement
documented by the certification repository. Verify actual hosting configuration
before changing the build. Preserve the custom domain and existing assets.

Since the initial assessment, the repository includes `chatbot/server.py` (Flask),
`chatbot/rag.py`, source extraction, a widget, evaluation fixtures and tests.
Homepage configuration points to a Cloud Run API; deployed configuration and
health have not been independently verified. The chatbot uses Chroma/BM25
retrieval over public course content. Its in-process rate limiter, public API and
citation-presence check do not establish private-paper authorization, durable
quotas or claim-level grounding. Tests that invoke real providers must not run in
default Studio CI. Review and reuse pure extraction/retrieval utilities and mock
patterns; preserve the public assistant and its knowledge corpus.

Existing RAG/inference animation examples and notebook exercises are educational
inputs to review, not validated Studio engines. Keep their routes working.

## Proposed modules

```text
AgenticEd/
  apps/studio/src/
    shell/
    labs/conceptlab/
    labs/inferencelab/
    labs/paper2lab/
  packages/
    experiment-core/       # deterministic math, seeds and result schemas
    experiment-registry/   # concept/experiment IDs, content and references
    visualization/         # controls, matrices, plots, accessible alternatives
    api-client/            # generated/validated transport contracts
  services/studio/
    api/                   # authentication, workspaces and job requests
    gateway/               # shared provider routing and spend enforcement
    papers/                # extraction, retrieval, grounding and exports
    workers/               # bounded document-processing jobs
  supabase/migrations/
  tests/studio/
  docs/studio/
```

Use React/TypeScript with a Studio-only Vite build as the frontend proposal.
Academy pages remain static and unconverted. Create static HTML entry points for
`/studio/`, each lab, and registered experiment routes; verify direct refreshes
without relying on server rewrite rules. Private papers use a generic workspace
entry page; do not publish paper-specific static pages or secret query parameters.
Namespace local preferences/progress; never modify existing course storage keys.

Use SVG/HTML and small visualization utilities first; lazy-load equation rendering
and tokenizer/model assets. Do not install overlapping chart/diagram libraries.
Match Academy typography/colors with Studio-scoped styles, light/dark themes,
keyboard controls and reduced motion. Shared charts have text/table alternatives.

ST-01 backend decision: a separate FastAPI/Pydantic Studio service, with the
existing Flask chatbot preserved. The trade-off against Flask integration is
recorded in ARCHITECTURE_DECISIONS.md. No backend dependencies installed in ST-01.
Do not rewrite or silently route the public chatbot through paid Studio quotas.

Reuse PostgreSQL/Supabase capabilities where suitable; verify Auth, private Storage
and pgvector availability. Private research must not enter the public chatbot
index. Start with one durable job queue and restricted worker; PostgreSQL-backed
jobs are the initial proposal. Redis, Qdrant, LangGraph and GPU infrastructure need
demonstrated requirements before adoption. Versions/licenses require review.

## Shared contracts

Experiment registry fields:
`id`, `version`, `lab`, `title`, `description`, `difficulty`, `conceptIds`,
`prerequisiteIds`, `parameterSchema`, `resultSchema`, `defaultParameters`, `limits`,
`executionType`, `evidenceType`, `visualizationType`, `learningObjectives`, `units`,
`assumptions`, `references`, `fixtures`, `reviewStatus`.

Separate execution (browser/server/provider) from evidence
(illustrative/simulated/measured). Export version, parameters, seed, assumptions,
result and source metadata. Validate imported state; never execute supplied code.
Core browser computation has no dependency on API availability or login.

Private records: workspaces, memberships, papers, paper versions, source blocks,
jobs, analyses, conversations, saved runs, usage events and budget reservations.
Use immutable IDs and paper content hashes. Authorization derives workspace
membership from the session; a client workspace ID is not authorization. Apply
the same boundary to SQL, object storage, search, caches, exports and workers.

Proposed API contracts, all versioned under `/v1`:

| Contract | Behavior |
|---|---|
| `GET /capabilities` | Enabled providers, models and features; no secrets |
| `POST/DELETE /credential-sessions` | Create/revoke session BYOK; deletion addresses an opaque session ID |
| `GET /usage` | Funded/BYOK usage, reservations and remaining allowances |
| `POST /runs`, `GET /runs/{id}` | Optional authenticated saved experiment state |
| Paper/job routes | Defined in [Paper2Lab](PAPER2LAB_PLAN.md) |

Schemas define bounded input, response version, result classification, request ID
and structured error codes. Use idempotency on job/paid-request creation. Validate
contracts at both boundaries; share generated schemas rather than duplicate rules.

## AI and operational foundation

Authenticate private/AI features; allow anonymous deterministic learning. Start
with personal workspaces; team roles are later. Approve account recovery and
deletion behavior before enabling accounts. Keep credentials server-side and
separate service roles from tenant queries.

One managed provider plus approved NVIDIA/OpenAI-compatible BYOK is the initial
scope, contingent on access. Use explicit mode selection, capability checks,
timeouts, bounded retries, cancellation and normalized errors. Provider base URLs
are allowlisted. No silent BYOK-to-funded fallback. Price versions and estimated
versus reported token usage are visible; embeddings and retries count too.

Reserve a maximum request budget atomically before dispatch, enforce output
limits, then reconcile actual usage. Fail closed when enforcement is unavailable.
Have daily/monthly user limits, global cap, concurrency limits and an admin kill
switch. Final amounts need operating-budget approval, not arbitrary defaults.

Session-only BYOK means temporary server-side custody, no browser persistence,
logs or database keys. A single-instance memory design loses keys on restart;
multi-instance deployment requires an explicitly reviewed ephemeral secret store.
Workers use narrowly scoped gateway access, not provider credentials. Expired
sessions pause dependent jobs and require reconnection.

Provide staging/production separation, secret-redacted logs, request IDs, job and
error metrics, backup/restore verification, rollback and operator runbooks. Hosting
and DNS changes, paid services and live paid validation require explicit approval.

## Sequencing and acceptance gates

| ID | Milestone | Dependencies | Exit criteria |
|---|---|---|---|
| S0 | Baseline/decisions | Plan approval | Route/deployment inventory, scientific owner, threat model, budget and supported workload agreed |
| S1 | Shared frontend | S0 | Studio-only build, registry schemas, accessible controls, real example calculation and legacy regression baseline |
| C1-C4 | ConceptLab | S1 | Four experiments satisfy their plan's mathematical and interaction gates |
| I1-I4 | InferenceLab | S1 | Five simulations satisfy reproducibility, units and boundary gates |
| S2 | Identity/gateway | S0/S1 | Isolation, quota races, key revocation, provider failure and funded/BYOK tests pass with mocks |
| P1-P4 | Paper2Lab | S2, plus C/I registry | Secure ingestion through cited Q&A, linked experiments and illustrative downloads |
| S3 | Release qualification | All launch features | Scientific, grounding, accessibility, security, load and legacy checks pass; recovery rehearsed |
| S4 | Publication | S3 and explicit approval | Approved deployment, smoke checks, monitoring and rollback available |

Concept and inference development can proceed independently after S1; this is a
dependency graph, not authorization to delegate agents. Gateway work precedes
AI-dependent paper features. No fixed eight-week commitment: estimate after S0,
staffing and one complete vertical slice, with scientific review capacity included.

## Quality, risks and open decisions

CI: deterministic math/seed fixtures, schema/API tests, tenant policy tests,
mock-provider failures, and Playwright journeys. Preserve search dropdown,
metrics, chatbot, lessons, quizzes, portfolio, certificates and mobile navigation.
No paid calls in CI; do not blindly run inherited live-model tests.

Proposed performance gates: common control updates under 100 ms on a named
mid-range reference device; initial Studio JavaScript at most 250 KB gzip excluding
lazy model assets. Measure and revise with evidence. Define launch concurrent
users, document limits, queue targets and availability objectives before load tests.

Main risks: scientific overclaiming (review/fixtures), private-data leakage
(authorization tests), cost overruns (atomic caps), parser abuse (bounded worker),
deployment regressions (isolated output), and scope growth (per-lab gates).
Long-running notebooks and GPU execution are explicitly outside launch.

Before implementation, approve repository/build and backend decisions. Before AI
release, approve provider/data residency, retention/deletion including backups,
document limits, pricing budget, browser support, capacity and operational owner.
Keep domain-specific decisions in the individual plans; update this document for
shared decisions and the tracker for actual progress/evidence.
