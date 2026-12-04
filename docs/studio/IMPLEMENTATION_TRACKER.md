# AI Studio implementation tracker

## IL-06 — implemented; verification pending (2026-12-04)

Integration of the five InferenceLab experiments.

- Catalog: the Studio catalog now has a lab filter (All labs / ConceptLab /
  InferenceLab) next to the search; the InferenceLab page lists all five.
- Scenario files (shared): `packages/experiment-core/src/scenario.ts` defines a
  strict, versioned file (format `agenticed-studio-scenario`, formatVersion 1)
  holding inputs, units, experiment version, evidence type, execution mode
  (`browser`) and assumptions. Import checks size (64 KiB), JSON, forbidden
  keys (`__proto__`, `constructor`, `prototype`), format, experiment id, major
  version, then the experiment's own input schema. Results are always
  recomputed; a stored summary is informational and ignored. `ScenarioFiles`
  in packages/visualization gives Export, Save in this browser, Load, Delete and
  Import, wired once in ExperimentFrame for all five pages. Browser storage is
  written only when the user presses Save, under
  `agenticed:studio:inferencelab:scenario:<id>:v1` (PROPOSED IL-D11). Pages
  with fixed request lists (kv-cache, batching) refuse files that contain one,
  with a message, because their forms only show seeded workloads.
- Return links: every InferenceLab page ends with "Where to go next": the
  experiments before and after it (from prerequisiteIds), ConceptLab
  experiments that share a concept id (none share one yet), the InferenceLab
  page and the Studio catalog.

Release gate evidence (plan sections "Verification" and milestone I4):
| Gate | Evidence |
|---|---|
| Scientific fixtures | 58 unit tests incl. the 512 MiB reference, format/rounding, paging, roofline and batching hand traces |
| Versioned replay | hand-written v1 memory file recomputes 536,870,912 bytes; batching file replays to an identical simulation |
| Invalid imports | 15 refused cases in unit tests; 4 in e2e (bad JSON, wrong experiment, invalid input, over 64 KiB) |
| Local use without API/GPU | e2e blocks every request to other origins; all experiments still pass |
| Mobile/keyboard tables | every e2e test runs on desktop and mobile projects with a no-horizontal-overflow check; keyboard save tested |
| Legacy regression | test:baseline 5/5; studio routes and Academy pages unchanged |
| Performance | main bundle 115.27 kB gzip (limit 250 kB); lab pages lazy-loaded at 1.7–3.5 kB gzip; batching worker 4.57 kB |
| Scientific review | NOT done: needs an independent human reviewer |

Blocked / not done: links back to a specific paper need Paper2Lab (ST-03/ST-04)
and ConceptLab concept pages beyond softmax; no preset version is stored in the
file for the model-preset dropdowns (the inputs themselves are stored).

Checks run 2026-12-04: check:studio passed (58 unit tests incl. 7 scenario
tests; 3 route checks, 1 skipped as designed); test:baseline 5/5; test:e2e
46/46 in 2.1 minutes (an earlier run took 2.4); git diff --check passed. One
failure on the way: a file with a `__proto__` key was quietly accepted (no
harm, the key was dropped); it is now refused with a clear message.
The e2e suite now takes 2.1–2.4 minutes against
the 180 s global timeout; adding more tests will soon need a documented decision
(raise the timeout or split the run). Not changed in this task.

Pending: independent scientific review; approval of IL-D01 to IL-D11.

## IL-05 — implemented; verification pending (2026-12-04)

Batching and queues at /studio/inferencelab/batching/. One seeded workload
(Poisson arrivals, uniform prompt/output lengths; up to 500 requests) goes
through static, dynamic and continuous batching. Editable batch size, batch
timeout, queue capacity and timeout, largest allowed request, per-iteration
costs, warm-up and horizon. The simulation runs in a Web Worker in chunks of
500 events with Run and Cancel; changed inputs show a "results are from the
previous run" notice. Shows completed/dropped/queued/running per policy, a
conservation line (arrived = completed + dropped + queued + running), drop
reasons, p50/p95 latency and first-token time, throughput after warm-up, busy
share, why each run stopped, queue length over time (chart and table), a
latency histogram and per-request records. Labelled simulated, not measured.
Scheduling rules and caps PROPOSED (IL-D08, IL-D09); PRNG IL-D10.

Math: packages/experiment-core/src/batching-engine.ts (no Zod, used by the
worker through the new `./batching-engine` package export) and batching.ts
(schema, runBatching). Worker chunk is 4.57 kB; main bundle 113.75 kB gzip.

Checks run 2026-12-04: check:studio passed (51 unit tests incl. 9 IL-05:
hand traces for continuous refill and dynamic timeout, iteration cost formula,
explicit drop reasons, conservation and monotonic records over 25 seeds,
same-seed replay with one shared workload, warm-up/horizon reporting, event
cap, invalid inputs; 3 route checks, 1 skipped as designed);
test:baseline 5/5; test:e2e 42/42 in 2.0 minutes; git diff --check passed.
Failures on the way, both test-side: the dynamic hand trace expected [4, 14]
but the engine correctly starts the last request at once ([4, 11]); the first
e2e cancel input made every request too large, so the run ended instantly.
Note: e2e time (2.0 min) is getting close to the 180 s global timeout.

Pending: independent scientific review; approval of IL-D08 to IL-D10. Next: IL-06.

## IL-04 — implemented; verification pending (2026-12-04)

Prefill/decode at /studio/inferencelab/prefill-decode/. Editable model shape
(with optional preset fill), precision, prompt/output lengths, batch, peak
FLOP/s, bandwidth, both efficiencies and two separate overheads. Shows TTFT,
mean time per output token, total, output tokens/s, a time breakdown bar, a
stage table (FLOPs, bytes, compute and memory time, intensity, limiting
resource), a log-log roofline chart, machine balance and scenario comparison.
Labels read "Modeled lower bound, not a measurement" (efficiency 1, no
overhead) or "Modeled time ..., not a measurement" otherwise. Hardware numbers
are generic example values, not a device (IL-D02). Work model PROPOSED (IL-D07).

Shared addition: RooflineChart. Math: packages/experiment-core/src/prefill-decode.ts.

Checks run 2026-12-04: check:studio passed (42 unit tests incl. 7 IL-04
analytic fixtures: compute-bound prefill and bandwidth-bound decode by hand,
4,095-step closed form, single-token output, overheads added once, efficiency/
batch/bandwidth sensitivity, invalid inputs; 3 route checks, 1 skipped as
designed); test:baseline 5/5; test:e2e 40/40 in 1.9 minutes; git diff --check
passed. No failures in this task.

Pending: independent scientific review; approval of IL-D02/IL-D07. Next: IL-05.

## IL-03 — implemented; verification pending (2026-12-04)

Quantization at /studio/inferencelab/quantization/. Editable vector (up to 32
numbers, |x| <= 1e39), six presets (small weights, outlier, exact ties, FP16
limits, constant, zeros), absmax or user clip threshold, and FP32/FP16/BF16/
INT8/INT4 side by side: value bytes, scale (metadata) bytes, total, max/mean
error, overflow and clipped counts; per-value stored value, bit pattern or code,
and an error bar chart with table. States plainly that numerical error is not
model quality. Number schemes are PROPOSED (IL-D03, IL-D04, IL-D05).

Shared addition: BarList. Math in packages/experiment-core/src/quantization.ts
(roundHalfEven, roundToFloat, quantize, parseValueList).

Checks run 2026-12-04: check:studio passed (35 unit tests: FP32 and FP16
matched Math.fround / Math.f16round on 5,000 seeded values and edge cases, FP32
bits matched Float32Array, hand-worked FP16/BF16 bit patterns, ties, overflow,
subnormal and underflow, INT4/INT8 hand examples, clipping, constant, zero and
FP32-underflowing scales, byte accounting; 3 route checks, 1 skipped as
designed); test:baseline 5/5; test:e2e 38/38 in 1.9 minutes; git diff --check
passed. First unit run: 2 failures, both test-side: one expected -0 where 0 is
correct, and the registry contract test required object results; it now accepts
a described list (`items`) too. This is a deliberate test change.

Pending: independent scientific review; approval of IL-D03 to IL-D05. Next: IL-04.

## IL-02 — implemented; verification pending (2026-12-04)

KV cache growth and paging at /studio/inferencelab/kv-cache/. Seeded workload
(up to 12 requests) or a fixed request list, editable block size and pool,
Play/Pause/Step/Run to end/Restart, a labeled block grid, logical vs allocated vs
unused tokens and free blocks, a per-request table, a timeline line chart with a
table alternative, and MHA/GQA/MQA bytes for the same tokens. Allocation rules
are PROPOSED (IL-D06): first-come-first-served admission only when worst-case
blocks fit, lazy block allocation, lowest free block first, release at the next
step; no prefix sharing, sliding window, swapping or preemption.

Shared additions: seededRandom/randomInt (mulberry32, IL-D10, reused by IL-05)
and LineChart. Memory bytes reuse kvBytes from IL-01.

Changed: packages/experiment-core/src/{random,kv-paging}.ts (+index),
registry entry, visualization LineChart, page/HTML entry/Vite input/shell/CSS,
prepare-publish entry list, unit (kv-paging + registry contract), route and E2E
tests, EXPERIMENT_REGISTRY.md, lab README.

Checks run 2026-12-04: check:studio passed (24 unit tests incl. a hand-worked
three-request trace, the sum(ceil(t/B)*B) contract, zero-token release and
allocation invariants at every step for 60 seeds; 3 route checks, 1 skipped as
designed); test:baseline 5/5; test:e2e 36/36 in 2.0 minutes; git diff --check
passed. First E2E attempt failed because the test looked for a table inside a
closed details element; the test now opens it. Self-review before testing found
two engine bugs (zero-token reservations never released; queue in creation
rather than arrival order); both fixed and covered by tests.

Pending: independent scientific review; approval of IL-D06/IL-D10. E2E total
time is approaching the 180 s global limit. Next: IL-03.

## IL-01 — implemented; verification pending (2026-12-04)

GPU memory estimator at /studio/inferencelab/gpu-memory/. Editable model shape
(parameters, layers, attention/KV heads, head dimension), weight and cache
precision, requests and cached tokens. Weights, KV cache, quantization metadata
and runtime overhead are shown separately in bytes, GB (10^9) and GiB (2^30),
with a breakdown bar, table, live formula, scenario comparison, challenge and
optional budget ratio that never claims a model "fits". Presets: example values
(not a real model), Qwen2.5-7B-Instruct and Qwen2.5-0.5B-Instruct, cited to the
publisher's config.json/model card opened 2026-12-03 (PROPOSED, IL-D01).

Shared work: a separate prerequisite commit generalized registry limits, the
catalog and lazy experiment pages. New shared pieces: SelectControl, StackedBar,
ScenarioComparison, NumberControl integer/unit options, InferenceLab frame.

Changed: packages/experiment-core/src/memory.ts (+index export),
packages/experiment-registry/src/inferencelab.ts (+index), visualization,
apps/studio (page, frame, HTML entry, Vite input, shell, CSS), prepare-publish
entry list, unit/route/E2E tests, EXPERIMENT_REGISTRY.md, lab README.

Checks run 2026-12-04: check:studio passed (16 unit tests, 3 route checks, 1
published-folder check skipped as designed); test:baseline 5/5; test:e2e 34/34
in 1.9 minutes; git diff --check passed. The required fixture (32 x 8 x 128 x
4096 x 2 bytes = 536,870,912 bytes = 512 MiB) is a unit test. An earlier E2E run
failed 2 tests because a catalog link's accessible name had a stray space; fixed
with an explicit aria-label and rerun. Two deliberate test edits: the catalog
test now searches before clicking, and the InferenceLab page test checks the
available experiment instead of "not available yet".

Pending: independent scientific review; maintainer approval of IL-D01. Not
published: prepare:studio was intentionally not run. Next: IL-02.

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
