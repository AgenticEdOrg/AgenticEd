# ST-01 architecture decisions

Recorded 2026-12-02 under the user's explicit instruction to execute ST-01.
These decisions permit the subsequent local foundation task, not publication,
paid infrastructure, production migrations or live paid model calls.

## ADR-001: Repository and source ownership

Use one AgenticEd repository with separate lab modules and shared packages.
Leave Certifications as its existing independent source repository; its workflow
overwrites Academy's certifications folder. Do not hand-edit those generated
copies for Studio integration. Shared schemas and cross-lab changes are atomic.

Canonical brief: [../AGENTICED_AI_STUDIO_PLAN.md](../AGENTICED_AI_STUDIO_PLAN.md).
The original was absent and no matching file history was found in either local
repository. The new file is explicitly a reconstruction from the full earlier
conversation, not a byte-identical restored artifact. A pointer at the old workspace
path satisfies the root instructions without maintaining conflicting briefs.
Workspace AGENTS.md remains authoritative for this checkout; cloned-repository
contributors must receive those instructions before development. Plans describe
task scope; completed tracker evidence describes implementation state.

## ADR-002: Frontend build and routing

Choose React + TypeScript + Vite for Studio only. The existing Academy remains
static HTML/CSS/JS. A full Next.js migration would change deployment and routing
without a current requirement for server-rendered Studio pages. Plain independent
scripts would make shared matrix/state handling harder as experiments grow.

ST-02 will build to apps/studio/dist with base `/studio/` and multiple HTML entry
points. Local artifact composition will map that output to `/studio/`, never
overwrite existing root index.html or CNAME, and never rely on a catch-all 404 SPA
rewrite. `/studio/conceptlab/`, `/studio/inferencelab/`, `/studio/paper2lab/` refresh
directly. Known experiment pages receive concrete entries as implemented. Private
paper IDs use an authorized generic workspace view, not public generated pages.

ST-02 now adds private npm workspaces and a Studio-only build without changing
legacy script semantics. Root package.json coordinates checks and local preview.
Use selected SVG/HTML components and KaTeX only when needed; no default chart suite.
Vite supports static output, base paths and multi-page input:
[Vite build documentation](https://vite.dev/guide/build).

## ADR-003: Separate Studio Python API

Choose a separate FastAPI/Pydantic Studio service when ST-03 starts. Keep the
existing Flask chatbot deployed independently and preserve its API and widget.
This gives Studio typed request/response schemas and OpenAPI contracts while
isolating private research, budgets and job authorization from public course Q&A.
Framework features are documented in [FastAPI](https://fastapi.tiangolo.com/features/).

Alternative considered: Flask blueprints in the current chatbot. That reuses its
framework but couples a public in-memory-rate-limited course service to private
workspaces and lifecycle-heavy jobs. A new Flask service is viable, but would need
separate schema/documentation integration; FastAPI is selected for the new service.
Neither framework supplies tenant isolation or spending controls automatically.

Reuse reviewed pure retrieval utilities, not the public Chroma index, credential
loading, current in-process limiter or question logging. No backend dependencies
or runtime are installed in ST-01. Versions and supported Python runtime will be
pinned after compatibility review; host Python 3.14 is not an endorsement for the
older notebook/chatbot dependency sets.

## ADR-004: Persistence, jobs and model boundary

Use PostgreSQL/Supabase as the initial persistence candidate, with private object
storage and pgvector subject to capability and policy verification in ST-03.
One restricted document worker and durable PostgreSQL-backed jobs are the initial
design; no Redis, new vector service or GPU cluster at foundation stage.
All provider operations go through the shared gateway. Local labs have no API
dependency. Keep provider credentials server-side and enforce atomic spending
reservations before calls. Team sharing, OCR breadth and code execution are later.

## ADR-005: Publication boundary and current evidence

Local CNAME is agenticedacademy.com. Certifications' workflow publishes to
AgenticEdOrg/AgenticEd main; its README identifies GitHub Pages. No Academy Pages
workflow or Pages source settings are available in this checkout. Homepage meta
tags point at a Cloud Run chatbot URL; deployment health/configuration is not
verified. Local evidence does not prove remote settings.

Do not alter publishing in ST-01/ST-02. Produce reviewable static artifacts first.
Before any deployment, verify Pages branch/source, file allowlists, caching,
domain ownership and hosting rules. Exclude backend sources, secrets and internal
test artifacts from the published artifact. That future check is a release gate,
not a blocker for local Studio development.

## ADR-006: Repeatable offline baseline

Use Node's built-in test runner and a localhost-only static preview, plus pinned
Playwright for desktop/mobile Chrome. Browser requests cannot reach production:
preview swaps Supabase configuration for local fixtures, supplies mock chatbot
endpoints and sends a restrictive connection policy; browser tests also intercept
external URLs. Mock totals are test fixtures only, never production seed values.
The allowlisted preview does not expose backend source, dotfiles or SQL and does
not use a real Flask/LLM runtime. No credentials needed.

These checks measure behavior with local fonts/mock responses; they are not a
live provider, cross-browser, full accessibility or production security audit.
Use [Playwright configuration](https://playwright.dev/docs/test-configuration) for
projects/webServer settings. The existing chatbot suite has live tests and model
downloads; never run it indiscriminately as part of offline Studio checks.
