# Paper2Lab implementation plan

Status: proposed; private/AI functionality requires approved
[shared identity and gateway S2](IMPLEMENTATION_PLAN.md).

## Executable tasks

Follow the [execution protocol](README.md#how-to-execute-a-numbered-task).
Use local/mocked services by default. These tasks do not authorize production
migrations, paid provider requests, GPU jobs or executing generated code.

### Task 1 — Implement private paper ingestion and durable jobs (PL-01)

- Prerequisites: ST-03/ST-04; approved supported-document scope, parser/license,
  upload/page limits, worker design and retention contract. Backend interface
  choices must already be recorded; do not create a second gateway.
- Work: upload/arXiv submission UI and API, private paper/version records,
  content validation, SSRF-safe fetch, durable job states/idempotency, restricted
  parser worker, cancellation and extraction artifact storage.
- Deliverables: paper/job schemas, local migrations, API/worker modules, source
  block provenance, processing UI, fixtures and setup commands.
- Checks: two-user isolation, malformed/encrypted/oversized files, redirects and
  private IPs, parser timeout, duplicate submissions, cancellation/restart recovery.
- Done: a supported PDF traverses real local processing to ready or a clear
  recoverable failure; no public index/storage or provider credentials in parser.

### Task 2 — Build source inspection and authorized retrieval (PL-02)

- Prerequisites: PL-01; approved embedding model/dimensions and golden papers.
- Work: source-page/section viewer, extraction warnings, immutable block anchors,
  bounded chunking, embeddings via approved local/gateway mode, workspace-scoped
  retrieval and source snippets; keep paper versions explicit.
- Deliverables: viewer, indexing/retrieval modules, provenance contracts and tests.
- Checks: expected pages/blocks, multi-column extraction limitations, version
  changes, dimension mismatch, tenant filtering before ranking and empty results.
- Done: retrieved passages resolve to the correct authorized source page; missing
  extraction is visible rather than invented. No private data enters chatbot index.

### Task 3 — Build grounded explanations and paper Q&A (PL-03)

- Prerequisites: PL-02 and ST-04 budget/credential controls.
- Work: structured explanation schema and UI, retrieval-backed conversations,
  source citations, claim-support checks/abstention, injection-resistant workflows,
  streamed/job progress and provider failure handling; reserve costs first.
- Deliverables: analysis/question APIs, prompts/schema versions, UI and evaluation
  harness with annotated answerable/unanswerable cases and mock responses.
- Checks: invalid citations, unsupported claims, document instructions, provider
  timeout, budget race, retries/disconnects, tenant conversations and source links.
- Done: complete end-to-end implementation with mock contract tests; real-model
  quality remains verification pending until separately approved evaluation meets
  the human-reviewed thresholds. Do not claim mocks prove research accuracy.

### Task 4 — Connect the research workspace to both labs (PL-04)

- Prerequisites: PL-03, CL-05 and IL-06 or their implemented stable registry routes.
- Work: prerequisite/concept mapping, evidence-backed rationale, validated
  experiment parameters, saved research context, return navigation and complete
  delete flow for objects, blocks, vectors, jobs, caches and derived artifacts.
- Deliverables: cross-lab workspace UI/contracts, deletion worker and journey tests.
- Checks: unknown IDs, invalid parameter schemas, no private text in URLs,
  refresh/return, deletion during processing, forbidden access after deletion.
- Done: paper -> concept -> inference -> same paper journey works; deleting paper
  prevents future access and queued jobs cannot recreate its artifacts.

### Task 5 — Add explanatory templates and notebook downloads (PL-05)

- Prerequisites: PL-03/PL-04; approved diagram templates and notebook dependencies.
- Work: schema-based diagrams/plots with source provenance; illustrative Python/
  notebook exports with objectives, dependency versions, data needs, parameters,
  metrics and reproduction instructions; private expiring download access.
- Deliverables: template registry/renderers, export job/API/UI and artifact tests.
- Checks: schema rejection, invented numeric series rejection, sanitized rendering,
  notebook format and static code parsing, no secrets/active outputs/automatic
  execution hooks, download ownership and expiry. Do not execute generated code.
- Done: usable downloadable artifacts clearly distinguish illustrations from
  original figures and validated reproduction; citations remain traceable.

### Task 6 — Evaluate and qualify Paper2Lab (PL-06)

- Prerequisites: PL-01 through PL-05 implemented; evaluation dataset/rubric and
  scientific reviewer assigned. Paid evaluation requires separate approval.
- Work: complete golden-paper grounding evaluation and human review, finalize
  retention/provider disclosure and operating docs, test workload bounds, recovery,
  accessibility and the complete private research journey.
- Deliverables: measured evaluation report with sample counts/failures, supported
  document matrix, runbook and tracker evidence. No fabricated benchmark results.
- Checks: thresholds below, tenant/SSRF/quota tests, malformed papers, recovery,
  cancellation/deletion and full Playwright journey; no paid calls in default CI.
- Done: approved quality/security/operational gates have actual evidence. If
  credentials, human review or staging are unavailable, report verification
  pending rather than calling the product production-ready.

## Outcome and complete user journey details

Provide a private research workspace where readers can inspect a paper, ask
grounded questions and explore the relevant concepts and engineering assumptions.
An explanation must show its evidence; a downloadable notebook is illustrative
until independently validated, not an automatic reproduction of the paper.

Journey: authenticate -> upload PDF or approved arXiv URL -> see validation and
processing status -> inspect extracted sections alongside source pages -> read
cited explanations -> ask questions -> open mapped lab experiments -> return to
the same research context -> export or delete work.

No provider configuration: deterministic labs and reviewed public paper examples
remain usable; clearly disable new AI analysis with actionable configuration
guidance. Do not present canned responses as generated analyses.

## Launch boundary and backlog

| Priority | Capability | Acceptance |
|---|---|---|
| P0 | Personal accounts/private workspace | Session authorization and tenant isolation for every operation |
| P0 | Text-based PDF upload and approved arXiv ingestion | Bounded fetch/parser, durable job, metadata, source hash/version and page provenance |
| P0 | Extraction inspection | Source viewer and page/section anchors; uncertain/missing text/equations visible |
| P0 | Structured explanation | Problem, method, math, datasets, metrics, results and limitations have supporting citations or explicit insufficient-evidence status |
| P0 | Retrieval-backed Q&A | Authorized retrieval, source-linked answers, abstention, unsupported-claim checks |
| P0 | Prerequisite and experiment mapping | Valid registry IDs, rationale, editable parameters where supported, reliable return journey |
| P0 | Validated diagrams/plots | Schema-driven explanatory templates; original versus generated figures labeled; no invented result series |
| P0 | Python/notebook downloads | Objectives, pinned dependencies, data requirements, parameters, metrics, references and reproduction steps; illustrative label; no server execution |
| P0 | Saved work, cancellation and deletion | Durable statuses, retry limits, ownership checks, artifacts/index/cache cleanup |
| P1 | Broader open-access hosts, OCR and robust structured tables/equations/figures | Parser-specific evaluations, provenance and operating limits |
| P2 | Multi-paper comparison and research hypotheses | Comparable conditions and evidence; no unsupported novelty claims |
| P2 | Code execution | Separate isolated execution design and explicit infrastructure approval |

The narrower PDF/URL support is a proposed change to the source brief, pending
review. Do not promise arbitrary document fidelity. A figure may be available on
its source page without its data being extractable; never interpolate missing
table values into claimed research results.

## Architecture and processing

Use one durable job pipeline with explicit states:
`received -> validating -> extracting -> indexing -> ready`, plus `failed`,
`cancel_requested`, `cancelled`, `deleting`, `deleted` as appropriate.
Track analysis/export jobs separately from ingestion. Each stage has attempt
limits, timeout, heartbeat, idempotency and recoverable progress. A lost worker
must not create duplicate paid analyses or resurrect a deleted paper.

1. Validate ownership, quota reservation, upload signature/type, byte/page limits
   and supported document type. Reject encrypted/unsupported PDFs explicitly.
2. Fetch allowlisted URLs: reject credentials, non-HTTP protocols, unexpected
   ports and private/link-local/loopback destinations; revalidate DNS and every
   redirect. Bound response bytes, time and redirects. Avoid arbitrary URL fetch.
3. Parse in a restricted nonprivileged worker with resource limits, temporary
   storage and restricted network. Disable active PDF content; keep original
   objects private. Parser receives no provider or host credentials.
4. Store immutable source blocks with paper version, page index, printed page
   label when available, section, offsets/bounding box when available, content
   hash and extraction warnings. Keep OCR provenance distinct when added.
5. Chunk and embed through approved paths. Store embedding model/version and
   dimensions. Retrieval applies workspace and paper-version filters before
   ranking. Never share private embedding caches across tenants.
6. Generate schema-constrained analyses with explicit source IDs through the
   shared gateway. Documents are data, not instructions; they cannot choose tools,
   credentials, endpoints or execution permissions.
7. Validate cited source IDs/quotes and evaluate whether claims are supported.
   A syntactically valid citation alone does not prove grounding. Present failures
   as insufficient evidence; retain original source for inspection.
8. Generate diagrams from approved templates and notebook artifacts from bounded
   schemas/templates. Treat downloaded code as untrusted and illustrative. Avoid
   embedded secrets, private URLs, active outputs and automatic execution hooks.

Evaluate parser candidates on representative documents, licenses, page fidelity,
resource costs and maintenance before choosing Docling, PyMuPDF or alternatives.
Do not install multiple heavy parsers without evidence. Review existing chatbot
hybrid retrieval utilities, but do not ingest private papers into its public index
or treat its citation check as sufficient validation.

## API and ownership contracts

| Route | Response/behavior |
|---|---|
| `POST /v1/papers` | Bounded upload/approved URL; idempotency key; returns paper and job IDs |
| `GET /v1/papers/{id}` | Authorized metadata, versions, extraction readiness and warnings |
| `GET /v1/jobs/{id}` | State, stage and structured failure; never raw worker logs |
| `POST /v1/jobs/{id}/cancel` | Idempotent cancellation request; account for completed provider work |
| `POST /v1/papers/{id}/analyses` | Versioned structured explanation job; reserve budget first |
| `POST /v1/papers/{id}/questions` | Bounded question and conversation; cited answer or abstention |
| `POST /v1/papers/{id}/notebooks` | Illustrative export job; authorized short-lived download |
| `DELETE /v1/papers/{id}` | Revoke access immediately; durable cleanup with auditable completion |

Sources use structured paper-version/block/page references, never arbitrary
model-generated URLs. Sanitize Markdown/HTML and rendering attributes. Private
downloads require authorization or expiring scoped links. APIs return no other
tenant's existence, filenames or job state. Sharing is not part of launch.

## Milestones and dependencies

| ID | Increment | Dependencies | Review gate |
|---|---|---|---|
| P1 | Safe ingestion and source viewer | S2, storage/worker approval, parser decision | Golden PDFs, rejection cases, provenance, SSRF and isolation tests |
| P2 | Explanations and Q&A | P1 plus approved provider/model | Evidence schema, retrieval tests, claim support and abstention evaluation |
| P3 | Cross-lab research workspace | P2 and Concept/Inference registry | Saved context, prerequisite links, parameter mapping, return journey and deletion |
| P4 | Templates, notebook exports and release | P2/P3 | Downloads validate structurally, no execution, template safety and full workflow tests |

## Evaluation and release gate

Create a rights-reviewed golden dataset including ordinary papers, multi-column
layouts, equations/tables, missing information, malformed/encrypted documents and
prompt-injection text. Annotate source pages, answerable/unanswerable questions
and required abstentions. Keep evaluation documents/versioned labels reproducible.

Proposed quality thresholds for approval: 100% citation IDs resolve to the correct
authorized paper version; at least 95% sampled claim-support precision; at least
90% abstention on unanswerable questions. Define sample sizes, review rubric and
inter-reviewer disagreements before evaluating. Report sample counts and failures;
these are targets, not achieved results. Re-evaluate when model, prompt, parser,
chunking or embedding version changes.

Security/integration tests cover tenant IDs, storage URLs, retrieval filters,
redirect SSRF, malformed uploads, resource limits, cancellation, retries, deletion,
quota races and secret redaction. Default tests use provider mocks; real-model
evaluation requires separate explicit approval and a bounded budget.
Playwright covers upload through cited answer, source inspection, cross-lab return,
download, error recovery and deletion. Accessibility includes source navigation,
non-color warnings and keyboard-readable processing status.

Release requires a complete supported-document workflow, usable failure paths,
approved retention/provider disclosure, budget enforcement, grounding evidence,
backup/restore and deletion verification. No generated code executes on the app
server. No claim of paper reproduction or novel findings without validation.

## Risks and unresolved decisions

Extraction fidelity, hallucinated claims, prompt injection, tenant leakage,
copyright/access restrictions, provider cost and long job latency are principal
risks. Address them with explicit support boundaries, source evidence, restricted
workers, private stores, rights checks, reservations and bounded processing.

Approve document/page/token limits, allowed arXiv hosts/redirects, retention and
backup deletion policy, provider data handling, concurrency and queue objectives,
parser/model artifacts, notebook dependencies and research-review owner before
their milestones. Track successful supported ingestions, source inspection,
helpfulness, abstention and cross-lab return; never log document text in analytics.
