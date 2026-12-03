# AI Studio implementation tracker

## CL-06 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending. Every automated release gate passes,
but the plan's independent scientific review has not been done and no reviewer
is assigned, so ConceptLab is not released and this task is not "complete".
Branch feature/cl-06-validation (contains CL-01 to CL-06). Not merged, not
published to studio/, not deployed. See CONCEPTLAB_RELEASE.md for gate evidence,
known limitations, the empty reviewer record and maintenance notes.

Defects found and closed in this task:
1. Tokenizer performance: js-tiktoken's pair merge is quadratic; 2,000
   characters of Japanese took ~4.1 s (emoji ~1.1 s) per update. Replaced with an
   equivalent heap-based merge (~30 ms). Verified against Python tiktoken
   fixtures and against js-tiktoken's own encoder on 400 seeded random strings.
2. Accessibility: the sampling temperature slider had no accessible name (its
   label was taken by an <output>). Found by the new sweep; fixed.
3. Five pre-existing Studio page titles had "?" instead of the "·" separator.

Added: unit/workload.test.mts (bounded workloads), tokenizer cross-check test,
the accessibility/responsive sweep in e2e/studio.spec.mjs, CONCEPTLAB_RELEASE.md,
and updates to TESTING.md, README.md and this tracker.

Commands and results (Windows, Node 24.12.0, Chrome, port 4173):
run 1 (19:39-19:41): npm ci ok; check:studio ok (unit 66/66); baseline 5/5;
e2e 62 passed, 2 failed (the sweep found the unnamed slider, desktop and mobile).
Final run (19:42-19:43): npm ci exit 0; check:studio exit 0 (TypeScript ok,
unit 66/66, build ok, routes 3 passed + 1 skipped by design); test:baseline 5/5;
test:e2e 64/64. Main JavaScript 129.90 KB gzip (budget 250 KB).
After the final run, the CL-02 tiktoken fixture was re-stored with LF line
endings (identical data; it had CRLF, which `git diff --check` flagged), and
branches CL-03 to CL-06 were re-stacked on that commit. Confirmation run on the
re-stacked feature/cl-06-validation (ae79a33, 19:46-19:47): npm ci exit 0;
check:studio exit 0 (unit 66/66, routes 3 + 1 skipped); baseline 5/5; e2e 64/64.
`git diff --check` is clean on every CL branch. This tracker note was committed
after that run and changes documentation only.

Not run / remaining: scientific review (needs a named reviewer); manual
screen-reader and Firefox/Safari checks; publishing via prepare:studio and
deployment (not authorized); ST-03 cloud saves; custom embedding text.
ConceptLab task cards are finished; no InferenceLab or Paper2Lab task was started.

## CL-05 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending (automated checks pass; scientific
review not done). Branch feature/cl-05-journeys, based on
feature/cl-04-embeddings. Not merged, not published, not deployed. ST-03 is not
implemented, so there is no cloud save; local learning is fully available.

Built: versioned local progress with save/restore/delete/compare on all five
experiments; challenge completion tracking; ConceptLab learning path with
filters, prerequisites and progress; export/import with validation; clear with
confirmation; cross-lab links with ID-only return context and a return banner.

Changed/new files: packages/experiment-registry/src/progress.ts (new),
package.json (./progress export), index.ts (crossLabLinks, planned topics);
apps/studio/src/shell ScenarioPanel.tsx, ConceptLabHome.tsx, progressStore.ts
(new), App.tsx, studio.css; all five experiment components (scenario panel);
tests unit/progress.test.mts (new), e2e/studio.spec.mjs; docs.

Commands and results (Windows, Node 24.12.0, Chrome, port 4173, 19:35-19:37):
npm ci exit 0; check:studio exit 0 (TypeScript ok, unit 61/61, build ok, routes
3 passed + 1 skipped by design); test:baseline 5/5; test:e2e 62/62. No failures.

Not run / remaining: cloud sync (needs ST-03); scientific review.
Next eligible: CL-06.

## CL-04 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending (automated checks pass; independent
scientific review not done). Branch feature/cl-04-embeddings, based on
feature/cl-03-sampling. Not merged, not published, not deployed.

Decisions (agent, under the user's instruction to finish without asking):
embedding model all-MiniLM-L6-v2 (Apache-2.0) at a pinned revision; curated
precomputed vectors only; custom text deferred because the in-browser model or
gateway path is not approved (CONCEPTLAB_PLAN.md requires that approval first);
ST-04 therefore not needed. Recorded for maintainer review.

Built: /studio/conceptlab/embeddings/ with sentence A/B selection, cosine,
Euclidean, norms, normalization toggle, top-5 neighbours, PCA map with topic
colours, A-B link, distortion disclosure, table alternative, prediction,
challenge (cross-topic pair above 0.25), provenance panel, references, and
integrity-checked dataset loading with failure states.

Changed/new files: packages/experiment-core/src/embeddings.ts and
data/embeddings-all-minilm-l6-v2.json (new), index.ts; experiment-registry;
apps/studio EmbeddingExperiment.tsx and conceptlab/embeddings/index.html (new),
App.tsx, studio.css, studio-env.d.ts, vite.config.ts (dataset asset); scripts:
prepare-publish.mjs, reference-data/ (generators and README, new); tests:
unit/embeddings.test.mts (new), integration/studio-routes.test.mjs,
e2e/studio.spec.mjs; docs.

Data generation (user's PC, 2026-12-03 19:09-19:10): Transformers.js 4.3.2 in
D:/AgenticEd/.worktrees/tools, model files downloaded from Hugging Face (~90 MB,
outside the repository). Not part of build or tests.

Commands and results (Windows, Node 24.12.0, Chrome, port 4173):
first run 19:29 - npm ci ok; check:studio ok (unit 52/52); baseline 5/5;
e2e 52 passed, 2 failed: the route check counted the page's own dataset fetch
as an API call. The check now exempts only same-origin build-hashed data files.
Final run 19:32-19:33: npm ci exit 0; check:studio exit 0 (TypeScript ok, unit
52/52, build ok, routes 3 passed + 1 skipped by design); baseline 5/5;
e2e 54/54. Main JavaScript 127.10 KB gzip (budget 250 KB).

Not run / remaining: scientific review; custom-text path (needs approval).
Next eligible: CL-05.

## CL-03 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending (automated checks pass; independent
scientific review not done). Branch feature/cl-03-sampling, based on
feature/cl-02-tokenizers. Not merged, not published, not deployed.

Decisions (agent, under the user's instruction to finish without asking): filter
order temperature -> top-k -> top-p -> renormalize (Hugging Face default order);
T = 0 is greedy with earliest-index ties; top-p uses the smallest prefix whose
renormalized mass reaches p; Mulberry32 seeded draws; 1,000-draw cap.

Built: /studio/conceptlab/sampling/ with editable labels/logits (2-8 tokens),
temperature slider and exact field, top-k, top-p, seed and draws; six presets;
per-token table (after-temperature, filter decision, final, drawn); frequency
bars; first draws; saved-run comparison; prediction; challenge; explanation of
the order of operations; visible "synthetic scores" labels; references.

Changed/new files: packages/experiment-core/src/sampling.ts (new), index.ts;
packages/experiment-registry/src/index.ts; apps/studio SamplingExperiment.tsx
and conceptlab/sampling/index.html (new); App.tsx; studio.css; vite.config.ts;
scripts/studio/prepare-publish.mjs; tests unit/sampling.test.mts (new),
integration/studio-routes.test.mjs, e2e/studio.spec.mjs; docs.

Commands and results (Windows, Node 24.12.0, Chrome, port 4173, 19:24-19:26):
npm ci exit 0; check:studio exit 0 (TypeScript ok, unit 42/42, build ok, route
checks 3 passed + 1 skipped by design); test:baseline 5/5; test:e2e 50/50.
No failures in this task's Windows run.

Not run / remaining: scientific review. A real model recomputes logits after
each token; this experiment shows one step only, as stated on the page.
Next eligible: CL-04.

## CL-02 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending (automated checks pass; independent
scientific review not done). Branch feature/cl-02-tokenizers, based on
feature/cl-01-attention. Not merged, not published, not deployed.

Decisions (made by the agent while the user was away, under the user's explicit
instruction to finish all CL tasks without asking): tokenizers are OpenAI gpt2
and o200k_base via js-tiktoken 1.0.21 (MIT); vocabularies ship as separate
build-hashed JSON files verified by SHA-256 in a worker; typed special-token text
is treated as ordinary text; no built-in prices. Recorded for maintainer review.

Built: /studio/conceptlab/tokenizers/ with free text (2,000-character limit),
nine Unicode/code examples, side-by-side token chips with IDs, partial-character
byte tokens, table view, code point/grapheme/byte counts, comparison, prediction,
challenge (find text where GPT-2 uses fewer tokens), optional user-priced cost
arithmetic, special/chat-token explanation, versions/licences/hashes, references,
and download/integrity/cancel error states with retry.

Changed/new files: packages/experiment-core/src/tokenizer.ts (new), index.ts,
package.json (js-tiktoken 1.0.21); package-lock.json (js-tiktoken and base64-js
only); packages/experiment-registry/src/index.ts; apps/studio/vite.config.ts
(asset plugin, worker format, route); apps/studio/src/studio-env.d.ts (new);
apps/studio/src/labs/conceptlab/TokenizerExperiment.tsx and tokenizer.worker.ts
(new); apps/studio/conceptlab/tokenizers/index.html (new); App.tsx; studio.css;
scripts/studio/preview.mjs and prepare-publish.mjs (allow built .json, list new
routes); tests: unit/tokenizer.test.mts (new), fixtures/tokenizer-reference.json
(new), integration/studio-routes.test.mjs, e2e/studio.spec.mjs; docs.

Commands and results (Windows, Node 24.12.0, Chrome, port 4173, 19:21-19:23):
npm ci exit 0; check:studio exit 0 (TypeScript ok, unit 29/29, build ok, route
checks 3 passed + 1 skipped by design); test:baseline 5/5; test:e2e 46/46.
Shipped JavaScript stays under the 250 KB gzip budget (main 116.42 KB gzip);
vocabulary JSON (236 KB and 1,153 KB gzip) loads only on the tokenizer page.

Failures found and fixed: first Windows run had 6 browser failures. The local
preview only served html/css/js/png/svg/ico/woff, so vocabulary JSON returned 404
(preview allowlist now includes .json, matching prepare-publish); and the catalog
test still expected two experiments. Full rerun passed.

Not run / remaining: scientific review; manual screen-reader review; Python
fixtures cover 15 texts, not exhaustive Unicode. Next eligible: CL-03.

## CL-01 — implemented; verification pending (2026-12-03)

Status: implemented; verification pending. All listed automated checks pass;
the card's independent scientific review has not been done and cannot be
self-certified. Branch: feature/cl-01-attention (from AgenticEdOrg main 06614ce).
Not merged, not published to the root studio/ folder, not deployed.

Built: scaled dot-product attention experiment at /studio/conceptlab/attention/.
Editable bounded Q/K/V (1-4 tokens, d_k and d_v 1-4, entries -10..10); no mask,
causal and custom masks; stable row-wise softmax; five inspectable stages
(scores, scaled, masked, weights, output) with step controls; heatmap with a
plain-table toggle; row sums; worked example per stage; five presets; reset;
prediction; deterministic challenge (T3 >= 80% weight on T1); practical example
(labelled hand-picked vectors); multi-head explanation; assumptions, units and
references. No provider, API key or network dependency.

Decision (proposed to and approved by user with "go"): a fully masked row returns
zero weights and zero output with status "fully-masked" and a visible notice; no
division by zero and no uniform fallback.

Changed/new files: packages/experiment-core/src/attention.ts (new) and index.ts
(export, heatmap visualization type); packages/experiment-registry/src/index.ts
(attentionExperiment, experimentContracts, Attention removed from planned topics);
packages/visualization/src/index.tsx (MatrixEditor, Heatmap);
apps/studio/src/labs/conceptlab/AttentionExperiment.tsx (new);
apps/studio/conceptlab/attention/index.html (new); apps/studio/vite.config.ts;
apps/studio/src/shell/App.tsx (route, multi-experiment catalog/cards);
apps/studio/src/shell/studio.css; tests/studio/unit/attention.test.mts (new);
tests/studio/unit/softmax.test.mts (registry test uses per-experiment contracts);
tests/studio/integration/studio-routes.test.mjs (sixth route);
tests/studio/e2e/studio.spec.mjs (route, catalog, 4 attention tests);
docs/studio EXPERIMENT_REGISTRY.md, TESTING.md, README.md and this tracker.

Commands and results (Windows, Node 24.12.0, npm 11.6.2, installed Chrome,
preview port 4173, final run 2026-12-03 18:57):
- npm.cmd ci --ignore-scripts --no-audit --no-fund: exit 0.
- npm.cmd run check:studio: exit 0. TypeScript passed; unit 19/19 passed;
  build passed; route checks 3 passed, 1 skipped (published byte-equality check
  runs only with STUDIO_PREVIEW_SOURCE=published, by design).
- npm.cmd run test:baseline: 5/5 passed.
- npm.cmd run test:e2e: 40/40 passed (desktop and mobile), 45.0s.
- Shipped JavaScript 109.06 KB gzip, under the 250 KB budget.

Failures found and fixed: (1) a container pre-check found that an empty matrix
crashed the dimension refinement instead of being rejected; guarded and retested.
(2) First Windows e2e run: 38 passed, 2 failed (catalog test on desktop and
mobile) because the test clicked "Clear search", which only appears in the empty
state. Test step order corrected; no application change; full rerun passed.

Not run / remaining: independent scientific review (required before CL-06);
screen-reader and manual cross-browser review beyond Chrome; publishing via
prepare:studio and deployment (not authorized). Pre-existing: the softmax page
title contains a literal "?" where a separator character was lost; unchanged.

Next eligible task: CL-03 (no blocking decisions). CL-02 needs the two tokenizer
artifacts and licences chosen; CL-04 needs the embedding model/licence and custom
text path; CL-05 needs CL-01 to CL-04; CL-06 needs a named scientific reviewer.
No later task was started.

## Header navigation wrapping fix (2026-12-03)

Multi-word nav labels wrapped onto two lines because the links (~1,050px) did
not fit the 1200px header container. site.css now keeps labels on one line,
widens only the header container to 1400px, trims link padding (13px to 11px)
and collapses to the menu button at 1360px (was 1280px). No wording changed.
Validation: single-line links and no horizontal overflow measured at 1361, 1440
and 1670px; menu button active at 1360 and 390px; all 32 desktop/mobile
Playwright checks passed on port 4185. Not deployed.

## Homepage Studio navigation follow-up (2026-12-03)

Moved the homepage Studio entry from below search into the main navigation,
immediately after Learning Paths. The AI Studio link uses a subtle purple
highlight. Navigation collapses at 1280px to accommodate the additional item;
footer breakpoints remain unchanged. Desktop, tablet and mobile navigation
coverage checks the link, viewport fit and destination. No deployment performed.
Validation: production build, all 32 desktop/mobile browser checks (including
tablet navigation) and git diff --check passed. No test failures remain.

## ST-02 publishing follow-up (2026-12-03)

User reported Studio missing after deployment. The build was only present in
ignored apps/studio/dist, with no tracked /studio/ files or homepage entry link.
Prepared root studio/ artifacts and added Explore AI Studio on the homepage.
Added prepare:studio, guarded static copying, a published-folder preview mode,
configurable browser-test port and homepage navigation/artifact parity checks.
See PUBLISHING.md for preparation, deployment verification and rollback.
Existing hosting, CNAME, backend and production data are unchanged. No public
deployment performed. This publishes the foundation only, not unfinished labs.

Validation: build and TypeScript passed; 8 unit and 5 legacy integration tests
passed. Browser tests initially could not start because port 4173 was occupied;
rerun on port 4185 passed all 32 desktop/mobile checks without interrupting the
existing preview. All 4 publishing route/artifact checks passed, including byte
equality against the current build. git diff --check passed. An initial copier
run exposed a trailing-separator path comparison loop; it was stopped, corrected
with normalized paths and successfully rerun. No unresolved local test failures.

## ST-02 ? complete (2026-12-03)

Implemented the authorized shared foundation: Studio-only React/TypeScript/Vite
workspaces, scoped responsive light/dark shell, keyboard/skip navigation, lab
entry pages, searchable available experiment catalog, shared Zod schemas/registry
and accessible controls/table/evidence/reference components. One real deterministic
softmax example exposes editable bounded scores, computed probabilities and every
intermediate value, prediction feedback, presets/reset, assumptions and references.
No full ConceptLab/InferenceLab/Paper2Lab feature task is claimed complete.

Static artifacts: apps/studio/dist contains five actual HTML entry files and
hashed assets. Local preview mounts those at /studio/ without overwriting Academy
files or using a catch-all router. No deployment, production data changes, API
keys or paid calls. Theme alone is stored under agenticed:studio:theme:v1.

Changed/new areas: apps/studio HTML/config/src; three packages' manifests/src;
root package/lock and tsconfig.studio.json; preview composition; unit, route and
browser tests; task/setup/registry documentation and relevant scaffold guides.
Original Academy runtime files, CNAME and chatbot are unchanged.

Validation: TypeScript/build passed; 8 math/schema tests, 3 Studio route/artifact
checks, 5 legacy integration checks and 30 combined desktop/mobile Playwright
checks passed. Visual review covered overview, dark experiment and mobile layout.
Shipped JavaScript is approximately 101.73 KB gzip, below 250 KB. Reference-tested
math is explicitly not independent scientific review. See ST02_RESULTS.md.

Environment recovery: initial workspace-filter install did not register Zod and
the following install stalled; corrected manifests and bounded-timeout installation
completed. No unresolved install/test failures. Locked versions and npm ls validated.

Next eligible work: CL-01 attention, IL-01 memory (after preset choice), or ST-03
identity/private persistence once its policy decisions are made. Paper2Lab AI
work remains dependent on ST-03/ST-04. No later task was started.

## ST-01 — complete (2026-12-03)

Authorized by the user's explicit request to execute Task 1. Recorded build,
repository/source ownership, backend and deployment-boundary decisions in
ARCHITECTURE_DECISIONS.md. Reconstructed the missing original brief from previously
reviewed requirements as docs/AGENTICED_AI_STUDIO_PLAN.md, labeled its provenance,
and restored a pointer at the old workspace path. Inventory covers 35 HTML routes,
83 public assets, storage contracts and seven existing findings.

Added package.json/package-lock.json with only Playwright developer tooling,
.gitignore, scripts/studio/preview.mjs, playwright.config.mjs, integration/E2E
tests and the machine-readable route fixture. Updated relevant scaffold guides
and plan index; added ROUTE_INVENTORY.md, TESTING.md and BASELINE_RESULTS.md.
Existing application, chatbot, deployment and production data are unchanged.

Checks: Node integration 5/5 passed; Playwright desktop/mobile 16/16 passed,
clean exit (22.6s); local file-link inspection found no missing destinations;
whitespace validation passed. Full evidence and recovered environment failures
are in BASELINE_RESULTS.md. No live providers or production API traffic.

No blocker for ST-02. Remote hosting/config verification is a release gate;
scientific review, operating budgets and Paper2Lab scope decisions remain later
milestone prerequisites. ST-02 and all lab feature tasks remain not started.

## Project structure scaffold — complete within requested scope

User authorized initiating the three-lab directory structure. Added 21 README
guides under apps/studio, packages, services/studio, supabase/migrations and
tests/studio. They establish responsibilities, dependency boundaries and links
to the numbered tasks. No placeholder experiments or API implementations added.

Updated the plan index to record the scaffold and missing original brief:
E:/Agenticedacademy/docs/AGENTICED_AI_STUDIO_PLAN.md was not found during this
turn. Previously reviewed requirements remain available in the per-lab plans;
restore/identify the canonical brief as part of ST-01. No speculative replacement
was written. Workspace AGENTS.md was reread.

Verification: checked local Markdown links and expected directory guides;
git diff --check passed. No runtime/build/E2E tests apply to this documentation-only
directory scaffold, and none were claimed to run. Existing application files,
routes, chatbot, configuration and deployment are unchanged. No packages installed.
ST-01 and ST-02 are not complete; next eligible task is shared ST-01.

## Numbered execution tasks added

Added five shared-foundation/release task cards (ST-01 through ST-05) and six
cards per lab (CL-01 through CL-06, IL-01 through IL-06, PL-01 through PL-06).
Each card defines prerequisites, work, deliverables, checks and completion gates.
README defines task-scoped authorization, dependency handling, tracker evidence
and truthful implemented-versus-verified status. All product tasks remain not
started; only planning documents changed. A task instruction should name its file
or stable task ID. Start with shared ST-01/ST-02 before lab implementation.

## 2026-12-02: Per-lab planning package

Reviewed workspace AGENTS.md and docs/AGENTICED_AI_STUDIO_PLAN.md in full, plus
the current Academy integration and newly merged Flask learning assistant.
Created README.md, IMPLEMENTATION_PLAN.md, CONCEPTLAB_PLAN.md,
INFERENCELAB_PLAN.md and PAPER2LAB_PLAN.md in this directory.

Recommendation: one Academy repository with separate lab modules and shared
packages; independent deployments may still be appropriate. Each lab plan lists
scope, dependencies, milestones, tests, acceptance, risks and unresolved choices.
PDF support narrowing is explicitly proposed, not approved; notebook export stays
in the Paper2Lab launch scope pending a decision. Product implementation has not
started. Architecture approval, operating budget and owners remain outstanding.

## Homepage metrics visual polish

Added a pale violet gradient, soft static glow and hover border highlight to the
metrics strip. Retained dark numbers, muted labels, wrapping and the search
container's higher stacking order. Reduced-motion users get no transition.
Whitespace check passed; visual browser verification remains pending.

## Homepage search overlap repair

Raised the search container's stacking order above the animated metrics strip.
Both animations create stacking contexts, so the dropdown's own z-index did not
prevent metrics from painting over it. Change is limited to homepage CSS.
Whitespace validation passed; visual browser verification remains pending.

## Homepage metrics merge repair

The completed merge omitted the impact-metrics.js script from index.html while
retaining its counter elements. Restored the script alongside the chatbot script.
No database writes or counter resets. Verify both integrations remain present
when resolving future script-tag conflicts.

## 2026-12-02: Homepage impact strip

- Replaced No signup and certification tiers with Learners, Visits,
  Certificates issued and four available courses (Foundations plus three prep courses).
- Learners retains the existing session total with a definition tooltip; it is
  not a deduplicated person count. Certificates likewise count issued records.
- Countries represented is optional and hidden until its aggregate RPC returns
  a positive count. learning_reach.sql is prepared but has not been applied.
- Country labels come from learner feedback, not visitor geolocation. Free-text
  spelling variants can overcount; canonical country codes are future work.
- No production data or deployment changes. Live database and browser checks pending.

## 2026-12-02: Public page views

User authorized adapting the DeepAgentLabs Hits.sh pattern. Implemented a shared
script and badges on the six existing lesson pages; Studio routes do not yet exist.
The broader Studio implementation remains pending architecture approval.

- Production hosts: agenticedacademy.com and www.agenticedacademy.com.
- Only allowlisted lesson loads request the incrementing Hits.sh image.
- Badge reads use Shields dynamic JSON, not an incrementing badge image.
- Counts are page loads, not unique learners; no invented starting totals.
- Empty snapshot file is intentional. No scheduled snapshot updater is configured;
  a future updater must read statistics without requesting incrementing images.
- Unavailable counts remain hidden. Existing Supabase analytics remain separate.
- Privacy text describes the third-party requests.
- Add approved Studio paths to the shared allowlist when those pages exist.
- Not deployed. Live service behavior and visual browser checks remain unverified.

## Browsing-country tracking update

Supersedes feedback-country notes above. Production pages use Country.is and submit only an ISO country code to Supabase. Countries are deduplicated globally and successful submissions skipped for the rest of the tab session. Preview hosts are excluded. Homepage waits for recording before reading totals. Privacy updated. SQL prepared, not applied; not deployed. No historical backfill. Public client analytics can be spoofed and service outages affect coverage.
