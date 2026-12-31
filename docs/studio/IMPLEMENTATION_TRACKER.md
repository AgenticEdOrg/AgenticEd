# AI Studio implementation tracker

## Website research writer removed (2026-12-31)

The following ResearchLab entries are historical. Removed the website writer,
its bundled skill, UI, registry entry, preview exception, export dependency,
dedicated tests and generated assets. Restored the three-lab Studio build.
AgenticResearch remains separate. Typecheck, build, 122 unit tests and all
four published-preview checks passed. Desktop and mobile browser checks
confirmed the three cards, Paper2Lab navigation and 404 on the removed route.
No public deployment was performed.

## ResearchLab conference drafting and analysis

Added conference.ts and experiment.ts, updated ResearchLab.tsx, paper.ts,
writer.css, the Studio dependency manifest and lockfile (fflate for DOCX),
tests and static output. Word measured 6 pages and two columns for a 5,204
word layout fixture. The template is approximate. No research study ran.
Three selected abstract excerpts matched their titles in a development
check with name overlap. No benchmark inference is supported. Synthetic
matched pairs tested the independent-pair standard error calculation.
127 unit checks, build and four route checks passed. Browser tests reported
success including desktop/mobile Word downloads with a mocked model.
Long-form real-model output and conference compliance remain unverified.

## ResearchLab live writing

Updated paper.ts, ResearchLab.tsx, writer.css, browser tests, README and
static studio/ output. Streamed sections stay provisional until stage checks
pass. Non-streaming sessions retain stage updates. Typecheck, build, 124
unit cases and four static-preview checks passed. All 12 browser cases
reported success including interrupted streams on desktop and mobile.
Streaming used a mock model. Real model support remains unverified.

## ResearchLab interrupted writing

Updated paper.ts, ResearchLab.tsx, browser tests, documentation and static
studio/ assets. Replaced the shared deadline with per-stage deadlines and
in-memory recovery. Search precedes model startup. Cleanup errors cannot
discard a manuscript. All 124 unit cases, build and 4 published-preview
checks passed. All 10 browser cases reported success, including mocked
timeout and recovery on desktop and mobile. The original browser error
has no diagnostic trace. Live model and Crossref behavior remain unverified.

## ResearchLab reusable workflow (2026-12-25)

Replaced topic templates with a shared workflow under .agents/skills/research-paper-writer.
Updated the ResearchLab generator, view, styles, preview policy, static output,
tests and README. Optional Crossref discovery uses a user-visible query.
The same six stages apply to every topic. No hosted provider or execution.
Skill validation, typecheck, 124 unit cases, build and four static-preview
checks passed. The original network mock failed under the offline preview
policy. After moving the mock to fetch, all eight desktop/mobile cases
reported success. Real headless Chrome returned model unavailable and the
brief appeared. Live model quality and external retrieval are unverified.

## ResearchLab single problem statement (2026-12-25)

Supersedes the notes and handoff UI below. Updated the ResearchLab component,
paper generator, stylesheet, registry description, tests, README and static
studio/ output. One input generates an in-page proposal and Markdown download.
Use only an already available on-device model, with a labeled template fallback.
No hosted calls, automatic literature verification or measurements.
check:studio passed (124 unit cases), all four published-preview checks passed,
and four targeted desktop/mobile cases reported success with mocked browser
capabilities. Real model quality and public deployment remain unverified.

## ResearchLab local writing workflow (2026-12-25)

Implemented the first offline slice in apps/studio/researchlab, src/labs/researchlab,
the Studio shell, registry, Vite and publish route lists. The browser imports the
repository skill as text so writing requests and Codex share one instruction set.
No provider, project storage, execution or submission permissions are added.

Skill validation and check:studio passed (124 unit, 3 integration, published
preview initially skipped). Both researchlab.spec.mjs browser cases reported success.
Follow-up: regenerated the tracked studio/ HTML and assets with prepare:studio.
All four published-preview checks passed locally, including byte equality.
The public ResearchLab route returned HTTP 404. Deployment remains pending.
Full browser regression and scientific review remain pending. Next evaluate
manuscript quality with reviewed evidence before adding hosted generation.

## InferenceLab learning aids from mentor feedback on PR #20 (2026-12-07)

The mentor suggested these for ConceptLab on PR #20; the student asked for the
ones that fit InferenceLab. Optional improvements, not plan requirements.
- "Why this matters" line on the InferenceLab page and on all five experiments.
- "Start here" order: the InferenceLab page lists the five experiments as
  numbered steps, and points ConceptLab learners to Attention. "Where to go next"
  now also links ConceptLab experiments that point to this one (crossLabLinks).
- Glossary: 18 plain-English definitions (registry glossary.ts) shown with a new
  shared `Term` toggletip (keyboard: Enter/Space opens, Escape closes); inside a
  `TermArea` the definition opens below the paragraph so sentences are not split.
- Challenge hints now respond to the attempt: the hint appears only after a wrong
  answer, wrong answers are marked, and a second wrong try suggests changing
  inputs. The right answer shows a "What you just learned" card.
- "For reviewers": a collapsed section with experiment version, evidence, review
  status, the PROPOSED decision IDs and test files. Assumptions and units stay
  visible, because the InferenceLab plan's journey includes "inspect assumptions".
- Each challenge now marks its correct answer, and
  tests/studio/unit/challenges.test.mts checks it against the real calculation.
  The batching answer (continuous has the lowest p95 with default inputs:
  about 2.35 s vs 4.02 s static and 4.21 s dynamic, simulated) was previously
  "run it and check"; it is now stated and tested.
Not done (ConceptLab only): plain-English Attention intro, custom Embeddings sentences.

Checks run 2026-12-07: check:studio passed (122 unit tests incl. 6 new challenge
and glossary tests; 3 route checks, 1 skipped as designed); test:baseline 5/5;
test:e2e 80/80 in 4.1 minutes; git diff --check passed. Accessibility/layout
sweep of InferenceLab routes at 320/768/1024 px, light and dark: no overflow,
duplicate IDs or unnamed controls. Main bundle 145.92 kB gzip. Problems found on
the way: an open definition split its sentence (fixed with TermArea); a test
type error in challenges.test.mts (fixed).

## InferenceLab bug fixes after the merges (2026-12-07)

Local repo updated with AgenticEdOrg main 2bfcea1 (PRs #23 and #24: Academy pages
and LLM Fundamentals lessons; no Studio files changed, no conflicts).
A one-off accessibility/layout sweep (320/768/1024 px, light and dark) of the
InferenceLab routes found no overflow, duplicate IDs or unnamed controls.
Fixed:
- The InferenceLab page showed an empty "What's planned" list under "These
  capabilities are not available yet". The roadmap now appears only when a lab
  has planned topics. Regression check added to the "planned labs" e2e test.
- Lab status said "First experiments available"; it now says "5 experiments available".
- `test:e2e` could not pass on the merged branch: 78 tests need about 4-5 minutes
  with one worker, but the whole-run limit was 180 s. Raised to 600 s, PROPOSED
  IL-D12; per-test limit (30 s) and worker count unchanged; documented in
  TESTING.md and the assessment.
Not fixed (shared Studio shell, not InferenceLab-specific): browsers request
/favicon.ico on every Studio page and get a harmless 404, because the Studio
HTML entries declare no icon.

Checks run 2026-12-07: check:studio passed (116 unit tests; 3 route checks,
1 skipped as designed); test:baseline 5/5; test:e2e 78/78 in 4.3 minutes;
git diff --check passed.

## Merge of main (ConceptLab CL-01 to CL-06) into feature/inferencelab (2026-12-07)

Merged AgenticEdOrg main 2f616bf (PRs #20 to #22) into the InferenceLab branch
without rebasing. 13 files conflicted; both labs were kept. Required integration:
- The five InferenceLab experiments are registered in `experimentContracts`, with
  new result schemas (PagingStateSchema, QuantizationResultSchema,
  PrefillResultSchema, BatchingResultSchema) that check the real outputs,
  including batching conservation and quantization byte totals.
- ConceptLab's cross-lab note and the InferenceLab return banner no longer call
  InferenceLab topics "planned, not available yet".
- Test expectations updated to the merged catalog (10 experiments; a search for
  "attention" now also finds KV cache paging, tagged grouped-query-attention).
  Counts stay exact; no test was removed or skipped.

Checks run 2026-12-04 on the merged tree: check:studio passed (116 unit tests;
3 route checks, 1 skipped by design); test:baseline 5/5; git diff --check
passed; test:e2e FAILED on the 180 s globalTimeout (59 passed, 0 failed, the
rest did not start). The same suite with `--global-timeout=0` on the command
line passed 78/78 in 4.1 minutes. Main bundle 145.39 kB gzip.

Open: the e2e global timeout needs a decision; ConceptLab and InferenceLab use
two different local save formats (one shared format or two?).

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

## 2026-12-13: Publish InferenceLab build and rebuild RAG Lesson 1 page

After PRs #25, #26 and #27 were merged, the site (GitHub Pages from `main`) was checked against them.

- PR #25 changed only `apps/studio` source; `studio/` still held the 2026-12-03 build. Rebuilt with `npm run prepare:studio` and committed the new `studio/` output.
- PR #26 deleted `animations/RAG/Lecture 1/`, but `rag-lesson-01.html` still loaded `rag-pipeline.js` from it, so the live animation returned 404. Rebuilt `rag-lesson-01.html` from `content/rag/lesson1/rag-lesson-01.md` (recipe-guide example) with the new `<agenticed-rag-pipeline>` animation in 1.3, the `<agenticed-rag-3d-model>` model after 1.4, and a companion notebook card for `content/rag/lesson1/lesson-01.ipynb`.
- `tests/studio/fixtures/legacy-inventory.json` listed the deleted Lecture 1 files; replaced them with the lesson-1 animation and 3D model files.
- Checks run: `npm run check:studio` (typecheck, unit, build, routes), `test:studio-routes` with `STUDIO_PREVIEW_SOURCE=published`, `test:baseline`, and Playwright e2e (80 passed). RAG page checked in Chromium at 320, 390 and 1280px: both components render, no horizontal overflow.
- Open: `rag-course.html` still describes the course as a school-rules helper, while the rewritten `content/rag/outline.md` and Lesson 1 do not. Course-level copy needs a decision from the course owner. Not tested on Safari, Firefox or a real phone.

## ST-03 — in progress (2026-12-14)

Branch: feature/paper2lab.

Authorization: Mentor approved prerequisite work and
gave permission to proceed with the proposed ST-03 plan.

Baseline verification (2026-12-05):
- Node.js 24.12.0
- Python 3.13.15
- Docker 29.9.3
- Studio unit tests: 66 passed
- Studio route tests: 3 passed, 1 intentional skip
- Academy regression tests: 5 passed
- Browser E2E tests: 64 passed
- Total: 138 passed, 0 failed, 1 skipped

Implemented so far (local development only):
- Local Supabase configuration and migrations: `supabase/config.jsonc`,
  `supabase/migrations/20261214124449_studio_workspace_foundation.sql`,
  `supabase/migrations/20261214124655_studio_workspace_provisioning.sql`,
  `supabase/migrations/20261214130016_studio_current_workspace_lookup.sql`
  (workspace tables, RLS policies, personal workspace trigger provisioning,
  and `SECURITY INVOKER` `public.studio_current_workspace()` RPC).
- Studio FastAPI backend foundation in `services/studio/api/`:
  - `app/config.py`: `STUDIO_SUPABASE_URL` and `STUDIO_SUPABASE_PUBLISHABLE_KEY`
    only (no service-role keys or admin DB credentials).
  - `app/auth.py`: Bearer token validation via Supabase `/auth/v1/user`,
    confirming authenticated non-anonymous confirmed users and retaining the
    verified original Bearer token (`repr=False`) on `AuthenticatedUser`.
  - `app/workspace.py`: `get_current_workspace` and `CurrentWorkspace` / strict
    `_RpcWorkspaceRow` validation calling
    `POST /rest/v1/rpc/studio_current_workspace` with the verified user's
    original Bearer token, publishable key, empty JSON body, disabled redirects
    and `trust_env=False`; validates UUID workspace ID, non-empty printable
    workspace name, and `'owner'` role; handles missing membership (`403`),
    non-owner role (`403`), malformed payloads (`502`), timeouts (`504`), and
    unavailable services (`503`).
  - `app/main.py`: Preserved public `GET /v1/health` and added protected
    `GET /v1/workspace` ignoring frontend-supplied user/workspace IDs.
  - `tests/test_workspace.py`: 49 mocked-Supabase pytest cases covering health,
    missing config, missing/malformed/expired/invalid tokens, unconfirmed or
    anonymous users, two-user isolation, spoofed ID/key ignoring, missing
    membership, non-owner roles, malformed RPC payloads, upstream errors,
    timeouts, and token redaction in `AuthenticatedUser.__repr__`.

Backend verification (2026-12-14):
- Command: `Push-Location services\studio\api; .\.venv\Scripts\python.exe -m pytest -p no:cacheprovider -v; Pop-Location`
- Result: 49 passed, 0 failed (using mocked Supabase HTTP transport via
  `httpx.MockTransport`; live local Supabase Auth/RPC end-to-end HTTP call
  from FastAPI was not executed in this test run).

Remaining ST-03 work and blockers:
- Live end-to-end verification of `GET /v1/workspace` against running local
  Supabase Auth + PostgREST RPC.
- Private storage boundaries, saved-run contracts, account recovery/deletion
  integration, and migration rollback tests.
- Pending policy decisions: authentication and account recovery policies,
  retention and deletion contracts, final database and storage ownership review.

Restrictions:
- No production migrations or deployments.
- No paid API calls or production credentials.
- Preserve existing Academy functionality.

Verification: in progress (ST-03 not complete).
Next eligible task after ST-03 completion: ST-04 (not started).

### ST-03 live integration update (2026-12-14)

Mentor-approved policies:
- Local Supabase Auth with email OTP or magic link; no passwords.
- One personal workspace per user.
- RLS on all private Studio tables.
- Account recovery through email authentication.
- User data retained until requested deletion.
- Logs retained for 30 days.
- Usage records retained for 12 months.
- Complete deletion of associated files, embeddings and records.
- Backup removal within 30 days; production verification pending.

Live integration verification:
- GET /v1/health: HTTP 200.
- GET /v1/workspace without token: HTTP 401.
- GET /v1/workspace with invalid token: HTTP 401.
- Passwordless magic-link session exchange: successful.
- GET /v1/workspace with valid session: successful.
- Personal workspace and owner role verified.
- Returned workspace matched the provisioned test account.
- Database-level two-user RLS isolation verified.
- Automated backend tests: 49 passed, 0 failed, 1 warning.

Remaining verification and implementation:
- Live two-user API isolation and expired session rejection.
- Passwordless-only enforcement.
- Private storage and saved-run contracts.
- Complete deletion and retention enforcement.
- Migration rollback and final regression tests.
- Local network isolation and exposed secret rotation.
- Final database and storage ownership review.

This update supersedes the earlier pending policy decisions
and single-user live integration blocker.

Status: ST-03 in progress.
ST-04 and PL-01 have not started.
No production changes, paid APIs or deployments.

### ST-03 live two-user verification (2026-12-14)

- Two independent passwordless test accounts authenticated.
- Each account received its own personal workspace.
- Workspace IDs were confirmed to be different.
- User B supplied User A's workspace ID as a query parameter.
- Backend ignored the supplied ID and returned User B's workspace.
- Live workspace resolution and ID manipulation checks passed.
- Cross-user private storage and saved-run tests remain pending.
- ST-03 remains in progress.

### ST-03 strict passwordless authorization update

- Added restrictive RLS policies to both workspace tables.
- Added studio.is_passwordless_session() authorization function.
- Corrective migration requires a non-empty AMR array
  containing exclusively OTP authentication methods.
- All 10 simulated database authorization tests passed.
- Password, OAuth, mixed methods, unknown methods,
  missing claims and malformed claims rejected.
- Live magic-link authentication after strict migration passed.
- Correct personal workspace and owner role returned.
- Existing Academy and certificate tables unchanged.

Remaining:
- Live password-based session rejection.
- Live expired token rejection.
- Passwordless enforcement for future private resources.
- Private storage, saved runs, deletion and retention.

ST-03 remains in progress.
No production changes or deployment.

### ST-03 live password rejection and cleanup verification

- Created a temporary local password-based test account.
- Obtained a genuine password-authenticated session.
- Studio workspace API returned HTTP 403 Forbidden.
- Live password session rejection passed.
- Temporary test account deleted successfully.
- Remaining temporary accounts: 0.
- Orphan workspaces: 0.
- Orphan memberships: 0.
- JWT expiry confirmed as 3600 seconds.
- Live expired-token verification remains pending.
- Global Academy authentication settings unchanged.
- No production changes or deployment.

Next: private storage authorization and isolation.

### ST-03 private storage implementation and verification

- Created dedicated studio-private storage bucket.
- Public access disabled.
- Implemented three permissive and three restrictive RLS policies.
- Enforced workspace ownership and passwordless authentication.
- Two-user live upload and download tests passed.
- Cross-workspace read and upload requests rejected.
- Anonymous access rejected.
- File overwrite attempts rejected.
- Unauthorized deletion rejected.
- Authorized file deletion passed for both users.
- Downloads after deletion rejected.
- Remaining storage objects: 0.
- Orphan storage objects: 0.
- Confirmed STORAGE_BACKEND=file.
- Confirmed STORAGE_FILE_BACKEND_PATH=/mnt.
- Physical storage directory empty after deletion.
- No production changes or deployment.

Private storage verification completed locally.
PDF-specific upload limits remain pending mentor approval.
Complete workspace deletion and backup retention remain pending.

Next: saved-run schema and authorization.

### ST-03 backend and deletion lifecycle update (2026-12-16)

Implemented:
- Saved-run schema, validation and API endpoints.
- Restricted backend database role and workspace context.
- Workspace lifecycle states and deletion guards.
- Durable workspace deletion jobs.
- Job claiming, lease renewal and retry handling.
- Storage cleanup, database cleanup and verification stages.
- Concurrent job claiming and expired lease recovery.
- Deletion request lock-order improvements.
- Restricted storage cleanup role and authorization policies.
- Lease-aware storage cleanup context.
- Immutable context with lease token excluded from repr.
- Storage path validation and bounded cleanup batches.
- Retention policy metadata.

Verification:
- Database migrations applied: 31.
- Active local test workspaces: 4.
- Pending deletion job records: 0.
- Remaining storage objects: 0.
- Lease-aware storage and worker tests: 46 passed.
- Complete backend regression: 184 passed.
- Failed tests: 0.
- Existing Starlette deprecation warnings: 1.
- Database preservation after Supabase restart verified.
- Simulated storage authorization and RLS isolation passed.
- Concurrent job claiming and lease recovery tests passed.

Network isolation:
- Existing Windows inbound firewall restriction retained.
- Dedicated agenticed-local-secure Docker network created.
- Supabase successfully restarted on the dedicated network.
- Published ports remain bound to all interfaces.
- External network isolation remains unverified.
- Global Docker configuration was not modified.
- Real worker credentials remain disabled.

Remaining blockers and verification:
- Resolve local network isolation.
- Rotate previously exposed local secrets.
- Implement trusted lease-scoped worker authentication.
- Implement actual Storage API cleanup adapter.
- Verify physical file deletion and stale-lease protection.
- Verify complete deletion using real storage artifacts.
- Implement retention enforcement.
- Verify live expired session rejection.
- Complete account recovery and deletion lifecycle review.
- Complete workspace-scoped retrieval and cache contracts.
- Complete migration rollback and final regression checks.
- Verify existing public labs remain unaffected.
- Production backup retention requires separate verification.

Status:
- ST-03: In progress.
- ST-04: Not started.
- PL-01: Not started.
- No production changes, paid API calls or deployments.
- No unrestricted service-role credentials issued to workers.


### ST-03 restricted storage adapter update (2026-12-16)

Implemented:
- Restricted credential provider interface.
- Immutable temporary credential model.
- Credential format and expiration validation.
- Token redaction in object representations.
- Supabase Storage API cleanup adapter.
- Workspace and bucket validation.
- HTTP timeout configuration.
- Redirect and environment proxy restrictions.
- Sanitized HTTP error handling.
- Deletion response validation.
- Fresh HTTP transport per deletion batch.
- Multiple-batch and multiple-object handling.

Verification:
- Credential validation tests: 20 passed.
- Storage API adapter tests: 27 passed.
- Complete backend regression: 231 passed.
- Failed tests: 0.
- Existing deprecation warnings: 1.
- Execution time: 2.86 seconds.

Limitations:
- HTTP integration tests use mocked transports.
- Real credential issuance remains disabled.
- Actual Supabase response compatibility unverified.
- Physical worker file deletion unverified.
- External network isolation remains unresolved.
- Successful API responses alone do not prove
  physical deletion.

ST-03 remains in progress.
No production changes, paid API calls or deployments.


### ST-03 account recovery verification (2026-12-16)

Verified using local Supabase and FastAPI:
- Passwordless reauthentication successful.
- Original user identity preserved.
- Original personal workspace restored.
- Workspace owner authorization preserved.
- Both test accounts retain one workspace each.
- No duplicate membership records created.
- Other workspace excluded from current-workspace RPC.
- Missing authentication token rejected with HTTP 401.
- Invalid authentication token rejected with HTTP 401.
- Tampered authentication token rejected with HTTP 401.

Recovered failures:
- Initial OTP request returned HTTP 504.
- Retry succeeded without authentication changes.
- Corrected PowerShell email recipient extraction.
- Restarted local FastAPI backend successfully.

Pending:
- Genuine expired session rejection after token expiration.
- Recovery of individual saved artifacts.
- Recovery when registered email access is lost.
- Retention enforcement for future log and usage stores.
- Production backup retention verification.

Retention decisions:
- Existing four retention policies verified.
- No dedicated Studio log or usage tables currently exist.
- Usage retention to be coordinated with ST-04.
- Deletion job retention requires clarification.
- Retention enforcement remains incomplete.

ST-03 remains in progress.
No production changes, paid requests or deployments.


### ST-03 private retrieval and cache foundation (2026-12-16)

Implemented:
- app/workspace_scope.py
- Deterministic workspace-scoped cache keys.
- Separate retrieval, embedding and explanation namespaces.
- SHA-256 fingerprint hashing.
- Workspace identity and owner-role validation.
- Bounded fingerprint length.

Integration requirements:
- Derive workspace identity from authenticated server context.
- Never trust client-supplied workspace identifiers.
- Scope all private retrieval queries by workspace.
- Enforce database authorization independently of cache keys.
- Include document ID, document version, model version and
  relevant configuration in cache fingerprints.
- Never share private cached results across workspaces.
- Reject access to deleting or deleted workspaces.
- Remove private retrieval artifacts and cached results
  during workspace deletion.
- Keep public chatbot retrieval separate.
- Verify actual two-user isolation during PL02 integration.

Verification:
- Workspace cache key tests: 22 passed.
- Complete backend regression: 253 passed.
- Failed tests: 0.
- Existing deprecation warnings: 1.
- Execution time: 2.68 seconds.

Limitations:
- Cache key separation is not authentication.
- No actual private retrieval engine or cache store exists.
- Integration and cache deletion tests remain pending.
- Fingerprint limits and namespaces are provisional.
- No external cache infrastructure introduced.

ST-03 remains in progress.
No production changes, paid requests or deployments.


### ST-03 migration and rollback verification (2026-12-16)

Migration inspection:
- All 31 local migrations match database migration history.
- No missing or unapplied migrations.
- 17 migrations contain explicit transaction boundaries.
- 14 migrations lack explicit transaction boundaries.
- Existing applied migration files remain unchanged.

Transactional rollback verification:
- Temporary schema creation successful.
- Temporary record insertion successful.
- Explicit rollback successful.
- All 7 verification checks passed.

Intentional failure verification:
- Simulated duplicate primary key failure.
- Expected PostgreSQL error received.
- Expected process exit code: 3.
- Failed schema changes automatically rolled back.
- All 6 verification checks passed.

Database records preserved:
- Workspaces: 4.
- Workspace memberships: 4.
- Saved runs: 0.
- Deletion jobs: 0.
- Storage objects: 0.

Limitations:
- PostgreSQL transactional rollback verified.
- Supabase migration runner failure recovery not yet verified.
- Full migration replay and rollback require an isolated stack.
- Existing database reset deliberately avoided.
- No applied migration files modified.

ST-03 remains in progress.
No production changes, paid requests or deployments.


### ST-03 complete regression verification (2026-12-16)

Backend:
- 253 automated tests passed.
- Zero failures.
- One existing Starlette deprecation warning.
- Execution time: 2.68 seconds.

Studio frontend:
- TypeScript validation passed.
- 66 unit tests passed.
- Production build successful.
- Nine Studio routes verified.
- Three route integration tests passed.
- One published-preview test intentionally skipped.
- JavaScript gzip bundle budget passed.

Academy baseline:
- Five integration tests passed.
- Legacy routes and public assets preserved.
- Production configuration excluded from preview.
- Existing metrics and chatbot scripts preserved.

Browser end-to-end:
- 32 desktop tests passed.
- 32 mobile tests passed.
- Total: 64 passed in 2.9 minutes.
- Public labs load without backend API calls.
- Interactive experiments remain functional.
- Scenario saving and restoration verified.
- Accessibility and responsive checks passed.
- Existing Academy functionality preserved in tested flows.
- Chatbot verified using local fixtures.

Combined automated regression results:
- Total passed: 391.
- Total failed: 0.
- Total skipped: 1.
- Existing warnings: 1.

Limitations:
- Published-preview verification remains pending.
- Live chatbot provider behavior was not tested.
- Full isolated migration replay remains pending.
- Genuine expired-session verification remains pending.
- Physical worker deletion remains blocked.
- Retention enforcement remains incomplete.
- Network isolation remains unresolved.

ST-03 remains in progress.
No production changes, paid requests or deployments.


### ST03 - Strict saved-run validation and session expiry
Date: 2026-12-16
Status: Verified locally; ST03 remains in progress.

Implemented:
- Strict Softmax input and result schemas.
- Finite numerical values and bounded input scores.
- Mandatory result fields and probability normalization.
- Mathematical consistency checks against input scores.
- Validation of server runner output before persistence.
- Safe handling of invalid stored records.
- Updated existing saved-run API test fixtures.

Verification:
- Genuine Supabase-issued expired token rejected: HTTP 401.
- Token expired naturally at 11:03:32 IST.
- Expiration verified at 15:50:21 IST.
- Existing saved-run API tests: 24 passed.
- Dedicated schema tests: 42 passed.
- Real JavaScript runner compatibility: 12 passed.
- Malformed runner-output tests: 20 passed.
- Saved-run integrity tests: 4 passed.
- Total new automated tests: 78.
- Complete backend regression: 331 passed, 0 failed.
- Execution time: 6.74 seconds.
- One existing Starlette deprecation warning.

Limitations:
- Stored-record integrity tests use mocked transactions.
- Actual PostgreSQL rollback for corrupted records
  has not been independently verified.
- Numerical compatibility tested for 12 input cases,
  not every possible floating-point combination.
- Individual saved-artifact recovery remains pending.
- Full isolated migration replay remains pending.
- Retention enforcement remains pending.
- External network isolation remains unresolved.
- Physical deletion through restricted worker credentials
  remains unverified.

No production changes, paid API calls or deployments.

Next:
Continue remaining ST03 verification and mentor review.
ST04 and PL01 remain pending.


### ST03 - Saved-artifact recovery prerequisites
Date: 2026-12-16
Status: Security configuration verified; live recovery blocked.

Verification:
- Supabase URL and publishable key configured.
- STUDIO_DATABASE_URL not configured in checked terminal.
- Existing saved-run count: 0.
- All 8 backend permission checks passed.
- Backend can select, insert and delete saved runs.
- Backend cannot update or truncate saved runs.
- Backend cannot delete workspaces or modify deletion jobs.
- RLS enabled on all 5 Studio tables.
- All 4 saved-run security policies present.
- All 5 Studio tables owned by postgres.
- Backend owns no Studio tables.
- Backend login and privileged role attributes disabled.
- Backend has no parent role memberships.

Limitations:
- Forced RLS is disabled; restricted non-owner roles
  remain essential.
- Live saved-artifact recovery has not been verified.
- Restricted database connectivity remains unavailable.
- External network isolation remains unresolved.

Decision:
- Do not enable backend login or issue credentials
  until secure connectivity is established.
- Do not substitute administrator credentials.
- Preserve existing database permissions and records.

Next:
Prepare isolated migration replay without resetting
the existing Supabase environment.


### ST03 - Isolated migration replay preparation
Date: 2026-12-16
Status: Prepared; execution pending.

Completed:
- Separate AgenticEdReplay project directory created.
- All 31 migration copies verified by SHA-256 hashes.
- Separate database and service ports configured.
- Available resources: 18.22 GB disk, 8 CPUs,
  3.69 GB Docker memory.
- Separate inbound firewall rule configured.
- All 10 proposed replay ports covered.
- Preliminary external IPv4 host test unsuccessful
  as expected.
- Temporary HTTP test listener stopped.
- CLI recognized the isolated project.
- Database-only startup command available.
- Original database remains preserved.

Outstanding blockers:
1. Docker and IPv6 network isolation unverified.
2. Fresh migration replay and migration failure
   recovery remain unverified.
3. Live saved-artifact recovery requires secure
   restricted database connectivity.
4. Physical storage worker deletion requires
   trusted credential issuance and live verification.
5. Retention enforcement requires integration
   with future usage and logging stores.
6. Lost-email account recovery policy requires
   clarification.

Decision:
- No additional Supabase instance started.
- No restricted role login enabled.
- No administrator credentials used by the application.
- No production changes or paid API calls.
- Seek mentor guidance before closing ST03
  or proceeding to ST04.

### ST03 - Mentor review and conditional ST04 approval
Date: 2026-12-17

Mentor response:
"Proceed to st04 if they don't block"

Decision:
- Proceed with independent ST04 implementation.
- Keep unresolved ST03 verification items open.
- Do not bypass database or storage security.
- Use mock AI providers for local testing.
- Live database-dependent functionality remains
  subject to secure connectivity.
- No paid API calls or production deployments.

ST03: Verification pending.
ST04: Planning initiated.
PL01: Pending prerequisites.

### ST04 - Provider and budget approach approved
Date: 2026-12-17
Status: Implementation authorized.

Mentor response:
"Yes proceed"
"Once mock is done raise a PR so I can view the changes"

Approved approach:
- Shared AI provider gateway.
- OpenAI-compatible managed provider interface.
- NVIDIA and OpenAI-compatible BYOK interfaces.
- Mock providers for local implementation and testing.
- Temporary server-side credential sessions.
- Atomic budget reservations and reconciliation.
- Rate limits, concurrency limits and kill switch.
- Separate managed and BYOK usage tracking.
- Configurable synthetic budget limits for testing.
- Production budget amounts remain unconfigured.
- PostgreSQL durable budget store design.
- Live database connectivity verification remains pending.

Implementation batches:
1. Provider contracts and mock adapters.
2. Budget engine and concurrency controls.
3. Temporary credential session management.
4. Gateway execution, streaming and failure handling.
5. API integration and usage reporting.
6. Regression tests, documentation and pull request.

Restrictions:
- No live paid requests.
- No production credentials or deployments.
- No silent BYOK-to-managed fallback.
- No bypass of unresolved ST03 security controls.
- Mock verification does not prove live provider behavior.

Deliverable:
Raise a pull request for mentor review once the mock
implementation and associated tests are complete.

## ST-04 - Mock AI gateway implementation evidence

Date: 2026-12-17

Status: Mock implementation tested; mentor PR review pending.
Full ST-04 completion and production readiness remain pending.

### Completed mock implementation

- Provider contracts and model capability registry.
- Managed and BYOK mock execution.
- Temporary scoped credential sessions.
- Atomic in-memory budget reservation and reconciliation.
- Independent funding-mode monetary accounting.
- Rate, concurrency, capacity and execution limits.
- Deterministic chat and buffered streaming.
- Fixed-schema structured output and hash-vector embeddings.
- Authenticated API identity and request protection.
- Eight mock AI API endpoints.
- Workspace-scoped cost and token usage reporting.
- Sanitized known validation and execution errors.
- Default-disabled mock execution.

### Verification evidence

- Full backend regression: 752 passed, 1 warning.
- Existing ST-03 backend tests: 331.
- Added ST-04 tests: 421.
- API integration tests: 39 passed.
- Dedicated token accounting tests: 15 passed.
- Python application files scanned and compiled: 31.
- Selected credential/provider pattern findings: 0.
- Dependency consistency: passed.
- Tracked-diff whitespace verification: passed.

### Decisions and limitations

The implementation uses synthetic pricing and provisional
local limits. No live paid provider execution is enabled.

Credential sessions and accounting are process-local.
Restart and multi-instance behavior are not production-ready.

Streaming is buffered, embeddings are hash-based,
and structured analysis is fixed mock content.

Live authentication, actual network disconnect handling,
durable accounting, remaining quota reporting and retention
integration require further work.

Existing ST-03 verification blockers remain open.

Detailed operating instructions and limitations:
docs/studio/ST04_MOCK_GATEWAY.md

### Next action

Complete final repository review and submit the mock
implementation PR requested by the mentor.

### Isolated replay security verification - 2026-12-19

Status: Verification in progress. ST03 is not yet complete.

#### Verified infrastructure

- Replayed all 31 database migrations in an isolated local
  Supabase environment.
- Verified restricted backend and deletion-worker database
  connectivity using their respective database roles.
- Verified internal Docker network isolation and absence
  of published replay service ports.
- Verified Auth and Storage HTTP readiness.
- Verified private storage bucket configuration.

#### PDF parser evaluation

- Evaluated pypdf 7.4.2 under Python 3.13.
- Passed 30 evaluation checks, including extraction from
  three research papers containing 50 pages.
- Verified restricted Docker execution with no external
  network, non-root execution and bounded resources.
- Dependency audit reported no known pypdf vulnerabilities.
- Detailed results and limitations are recorded in
  docs/studio/PL01_PARSER_EVALUATION.md.
- Production ingestion implementation has not started.

#### Workspace and storage security

- Created two synthetic users through the actual Auth API.
- Verified automatic independent workspace provisioning.
- Passed eight private storage access checks using
  synthetic signed user tokens.
- Verified owner uploads and downloads.
- Verified cross-workspace upload and download rejection.
- Verified two physical test files and corresponding metadata.

#### Workspace deletion lifecycle

- Verified durable deletion job creation and lifecycle
  isolation.
- Verified restricted worker job claiming and object listing.
- Verified custom cleanup-role JWT compatibility with the
  actual Storage API.
- Verified expired and invalid-signature token rejection.
- Verified valid lease-scoped object listing.
- Verified incorrect-lease listing and deletion rejection.
- Verified cross-workspace listing and deletion rejection.
- Deleted the target workspace's physical test file through
  the actual Storage API.
- Verified removal of target storage metadata.
- Preserved the control workspace and its physical file.
- Restored temporary gateway role membership.
- Verified worker lease renewal and completion of storage,
  database cleanup and final verification stages.
- Verified completed job status with cleared lease fields.

#### Remaining work and limitations

- Trusted credential issuer is not yet implemented.
- Runtime deletion-worker integration remains pending.
- Temporary cleanup tokens were generated by a local
  test harness, not the final credential issuer.
- Synthetic authentication claims do not establish actual
  passwordless session recovery.
- Live saved-run persistence, populated saved-run isolation
  and populated saved-run deletion remain pending.
- Workspace deletion does not yet delete the Auth account.
- Both synthetic Auth accounts remain in the replay database.
- CLI migration lifecycle and failure recovery require
  additional verification.
- Original local stack IPv6 isolation remains unverified.
- No production changes, deployment or paid AI calls.
- Dependent Paper2Lab ingestion remains gated on required
  security prerequisites.

### Trusted deletion-only service approval - 2026-12-20

- Status: Mentor approved; implementation pending.
- Mentor response: "Yes Manoj this is good."
- Keep short-lived cleanup JWTs inside the trusted service.
- Expose only authenticated, lease-scoped deletion operations.
- Never return cleanup JWTs or signing secrets to the worker.
- Do not provide unrestricted service-role credentials.
- Preserve workspace isolation and physical deletion verification.
- Existing verification: 47 issuer tests and 129 deletion regression tests passed.
- Restricted PostgreSQL TCP and live Python connectivity verified.
- Temporary database credentials removed after testing.
- Isolated non-root Python integration image built successfully.
- Replay database, Auth and Storage restored after Docker shutdown.
- Existing workspace, completed deletion job and storage object preserved.
- Pending: positive live token issuance, trusted service implementation,
  worker integration and end-to-end security verification.
- No production deployment or paid execution authorized.

### Trusted deletion integration verification - 2026-12-20

**Task:** ST03 - Trusted workspace deletion service

**Status:** Successful isolated integration verified;
broader ST03 requirements remain open.

#### Implementation completed

- Dedicated restricted cleanup issuer database role.
- Lease validation before cleanup credential issuance.
- Short-lived, lease-scoped Storage cleanup JWTs.
- Trusted cleanup API with authenticated requests.
- Strict request validation and bounded request size.
- Request-read timeout and per-process concurrency limits.
- Fixed Unix-domain socket transport.
- Separate trusted service and deletion worker runtimes.
- Non-root trusted service execution.
- Socket directory ownership and permission validation.
- Read-only worker socket volume.
- Controlled SIGTERM and SIGINT shutdown handling.
- Explicit local and isolated replay Storage targets.

#### Security architecture

- JWT signing secret remains inside the trusted service.
- Worker receives only its restricted database credentials
  and shared socket authentication secret.
- Worker does not receive issuer database credentials,
  JWT signing credentials or service-role credentials.
- Storage cleanup authorization is restricted to an active
  deletion job, matching workspace and unexpired lease.
- No published host ports were used.
- Replay services operated on an internal IPv4 Docker network.
- Temporary database logins and gateway role membership
  were revoked after integration execution.

#### End-to-end integration evidence

The actual trusted service and deletion worker executed
in separate restricted Linux containers.

Initial synthetic data:

- Two workspaces.
- Three private physical documents.
- Three saved experiment records.
- Three Auth accounts.
- One pending deletion job.

Verified results:

- Deletion job completed on its first attempt.
- Target workspace removed.
- Target workspace membership removed.
- Both target saved experiment records removed.
- Both target Storage metadata records removed.
- Both target physical documents removed.
- Unrelated workspace remained active.
- Unrelated workspace membership preserved.
- Original unrelated saved experiment ID and values preserved.
- Original unrelated physical document path preserved.
- Original unrelated document content unchanged.
- All three Auth accounts preserved.
- Both deletion jobs completed.
- No unfinished deletion jobs remained.
- Temporary database credentials removed.
- Temporary gateway role membership removed.
- Temporary trusted service container removed.
- Temporary socket volume removed.
- Temporary host environment variables removed.

#### Verification results

- Cleanup-focused regression suite: 106 passed.
- Full Studio backend regression suite: 858 passed.
- Full backend execution time: 12.51 seconds.
- Zero backend test failures.
- One existing Starlette TestClient deprecation warning.
- Git tracked-diff whitespace verification passed.
- Three actual launcher startup/shutdown cycles passed.
- SIGTERM and SIGINT returned exit code zero.
- Socket removed after every tested graceful shutdown.
- Unsafe socket directory permissions rejected.
- Existing socket path preserved.
- Unauthorized and invalid cleanup requests rejected.
- Public API documentation endpoints disabled.
- No TCP listener in the isolated launcher test.

#### Issues identified and resolved

- Replay isolation verification initially checked the
  configured network mode rather than actual membership.
  Corrected to verify actual network membership.

- Uvicorn signal replay interrupted graceful socket cleanup.
  Corrected through controlled signal handling and verified
  through actual Linux process shutdown and restart tests.

- Optional pytest-socket plugin was unavailable.
  Existing Python environment was used with a temporary
  Python TCP connection guard.

#### Remaining limitations and follow-up

- Python TCP test guard is not complete network isolation.
- Synthetic saved runs were inserted through the restricted
  database role rather than actual experiment execution.
- Synthetic authenticated claims were used for the deletion
  request rather than a real OTP-authenticated HTTP request.
- Application-level saved-run persistence and recovery
  still require populated integration verification.
- Actual passwordless account recovery remains pending.
- Account deletion and workspace reprovisioning policies
  remain separate unresolved requirements.
- Forced termination and stale socket recovery are unverified.
- Worker crash recovery and retry integration remain pending.
- Hard end-to-end execution deadlines remain unverified.
- Concurrency limits are per process, not distributed.
- Trusted service holds a shared symmetric signing secret;
  compromise of that service remains a security risk.
- Storage cleanup SELECT permission can expose authorized
  target objects within the active cleanup scope.
- Original local-stack IPv6 isolation remains unverified.
- Backup retention and deletion lifecycle remain pending.
- Full Supabase CLI migration lifecycle remains pending.
- Production credential provisioning and rotation are pending.
- Production readiness has not been established.
- Live paid AI execution remains disabled.
- PL01 ingestion implementation remains gated by prerequisite
  resolution and required mentor review.

No production deployment, production data modification,
or paid AI execution occurred during this integration.

**Next:** Review implementation changes, add durable launcher
regression coverage, resolve remaining prerequisite checks,
and obtain mentor review before dependent ingestion work.

### Trusted deletion transport hardening - 2026-12-20

**Task:** ST03 - Trusted deletion security hardening

**Status:** Implementation and targeted verification passed;
broader ST03 requirements remain open.

#### Additional implementation

- Worker-side socket directory ownership validation.
- Worker-side socket ownership validation.
- Expected service UID and shared GID: 10001.
- Required directory permissions: 0750.
- Required socket permissions: 0660.
- Rejection of unexpected filesystem object types.
- No configurable remote transport or TCP fallback.

#### Permanent regression coverage

- Eight launcher signal-handling tests passed.
- Twenty-seven socket security tests passed.
- Combined cleanup security suite: 141 passed.
- Invalid configurations rejected before HTTP transport creation.
- Original signal handlers restored after normal and exceptional exits.

#### Actual Linux verification

- Restricted non-root container execution passed.
- Missing socket rejected.
- Correct private socket accepted.
- Four invalid socket permission modes rejected.
- Four invalid directory permission modes rejected.
- Correct permissions restored successfully.
- Regular file rejected.
- Symbolic link rejected.
- Temporary socket resources removed.
- Network disabled throughout this verification.

#### Remaining limitations

- Fixed runtime UID and GID reduce deployment flexibility.
- Actual mismatched ownership tested only through unit tests.
- Socket substitution race conditions remain unverified.
- Fresh cross-container HTTP integration after transport
  hardening has not been repeated.
- Forced termination and stale socket recovery remain pending.
- Python TCP test guard is not complete network isolation.
- Broader ST03 prerequisites remain open.
- Production readiness has not been established.

Final full backend regression: 893 passed, zero failures,
one existing Starlette deprecation warning, in 13.30 seconds.
Combined cleanup security regression: 141 passed.

No production deployment, production data modification,
or paid AI execution occurred.

**Next:** Prepare reviewed changes for commit and mentor review.

### ST-03 populated recovery and account deletion guard

Status: In progress; additional local verification completed.

#### Experiment persistence and recovery

- Actual application experiment execution verified.
- Saved-run persistence verified through the application.
- Populated database restart and application recovery verified.
- Three saved runs across two isolated workspaces preserved.
- Recovered softmax results independently recomputed.
- Cross-workspace reads and deletions rejected.

#### Passwordless authentication recovery

- Actual email magic-link delivery through isolated Mailpit.
- Actual Supabase Auth verification for two synthetic accounts.
- Existing user and workspace identities recovered.
- Actual Auth, Kong and PostgREST integration verified.
- FastAPI authenticated workspace and saved-run endpoints
  verified using TestClient without dependency overrides.
- Missing and invalid authentication rejected.
- Cross-user saved-run reads and deletions returned 404.

#### Temporary infrastructure cleanup

- Temporary gateway, PostgREST and Mailpit removed.
- Temporary PostgREST database role removed.
- Four synthetic refresh tokens and four sessions removed.
- Original replay Auth configuration restored.
- Auth and Storage readiness returned HTTP 200.
- Four restricted roles verified without login passwords,
  superuser privileges or RLS bypass.
- Existing private physical document preserved.

#### Account deletion security finding

A rollback-only database test reproduced a hard account
deletion bypass through the workspace owner foreign key.

Direct account deletion removed the workspace and saved runs
while leaving private storage metadata without a cleanup job.

The transaction was rolled back and original records preserved.

#### Implemented protection

Migration:
20261222193444_studio_account_deletion_guard.sql

- Replaces workspace owner ON DELETE CASCADE with
  ON DELETE RESTRICT.
- Prevents hard account deletion while a workspace exists.
- Requires workspace removal before hard account deletion.
- Does not introduce new privileges or destructive data changes.

#### Live database verification

- Active workspace account deletion blocked.
- Deleting workspace account deletion blocked.
- Account deletion after completed workspace cleanup allowed.
- Completed cleanup history preserved.
- Fresh account with the same email received a distinct
  workspace and correct owner membership.
- No previously deleted experiments or storage metadata restored.
- All lifecycle test transactions rolled back.
- Original physical document verified.

Final replay fixture counts:

- Auth accounts: 4.
- Active workspaces: 2.
- Saved runs: 3.
- Private storage objects: 1.
- Completed deletion jobs: 2.

#### Regression coverage

- Added tests/test_account_deletion_guard.py.
- Fifteen migration contract tests passed.
- Combined related backend suite: 228 passed.
- Migration contract tests are static SQL checks, not
  substitutes for live database integration tests.

Full backend regression:
908 passed, 1 warning in 12.91s

#### Remaining requirements and limitations

- Account deletion and reprovisioning tests used direct SQL
  transactions, not the actual Auth account deletion API.
- Soft deletion and complete account deletion orchestration
  remain unresolved.
- Same-account workspace recreation policy remains unresolved.
- Lost-email recovery policy remains unresolved.
- Forced termination and stale socket recovery remain pending.
- Worker crash recovery and retry integration remain pending.
- Hard execution deadlines and concurrency boundaries
  require further verification.
- Original local-stack IPv6 isolation remains unverified.
- Backup retention and full CLI migration lifecycle pending.
- Production credential provisioning and rotation pending.
- ST-04 live provider and durable usage requirements remain open.
- No production deployment or paid provider execution performed.
- PL-01 ingestion implementation remains prerequisite-gated.

The backend regression runner guards Python socket connect
and connect_ex calls against non-loopback IP destinations.
This is not a complete network sandbox.

### ST-03 worker crash recovery and socket hardening - 2026-12-23

Status: Implementation and local verification completed for this
recovery milestone. PR review pending. ST-03 overall remains open.

#### Database lease and retry verification

- Verified lease renewal and stale lease rejection.
- Verified retry delays of 30, 60, 120 and 240 seconds.
- Verified maximum attempt enforcement at five attempts.
- Verified expired processing jobs can be reclaimed.
- Verified exhausted jobs cannot be reclaimed.
- Verified stage preservation across storage cleanup,
  database cleanup and verification retries.
- Verified original completed jobs remained unchanged.

#### Actual worker process interruption

- Executed the restricted database claim adapter in a non-root
  Linux container.
- Claimed a disposable verification-stage job.
- Terminated the claiming process using SIGKILL.
- Confirmed durable processing state and original lease remained.
- Simulated lease expiration using an administrative timestamp update.
- Reclaimed the job using a fresh restricted worker process.
- Confirmed attempt increment and replacement lease token.
- Confirmed the old lease token could not renew the job.
- Completed verification using the replacement lease.
- Removed the disposable job and revoked temporary credentials.

#### Concurrent database claiming

- Used independent restricted PostgreSQL connections.
- Held the first claim transaction open while a competing
  connection attempted to claim the same job.
- Verified the competing claim returned no job.
- Verified the committed active lease prevented duplicate claiming.
- Verified the winning claimant completed the job.
- Verified completed jobs could not be reclaimed.
- Removed disposable test data and revoked temporary credentials.

#### Trusted cleanup server socket recovery

Reproduced the original failure in a disposable Linux container:
SIGKILL left a stale Unix socket that blocked subsequent binding.

Updated app/trusted_cleanup_server.py to provide:

- Exclusive server-lifetime file locking.
- Non-blocking lock acquisition.
- Symbolic-link protection for the lock file.
- Lock ownership, permissions and hard-link validation.
- Existing socket type, ownership and permission validation.
- Bounded connection probing.
- Stale socket removal only after connection refusal.
- Socket identity revalidation before removal.
- Rejection of live sockets and ambiguous connection failures.
- Persistent lock file with operating-system lock release on exit.

The socket directory must remain trusted and owner-controlled.
The lock file is intentionally retained across service restarts.

#### Regression and Linux integration verification

Added tests/test_cleanup_socket_recovery.py with 28 tests.

Initial Windows test execution:
- 13 passed and 15 failed because socket.AF_UNIX was unavailable.
- Corrected the mocked test fixture without weakening runtime checks.

Final verification:
- Dedicated socket recovery tests: 28 passed.
- Combined related regression tests: 135 passed.
- Actual Linux launcher integration: 13 checks passed.
- Full Studio backend regression: 936 passed in 14.50 seconds.
- Zero failed tests.
- One existing Starlette deprecation warning.

Linux integration verified:

- Actual server startup and HTTP readiness.
- Socket ownership and permissions.
- Exclusive lock file configuration.
- Competing server rejection.
- Original service availability during contention.
- Actual SIGKILL termination and stale socket persistence.
- Automatic stale socket recovery.
- Recovered HTTP service availability.
- Original lock inode preservation.
- Graceful SIGTERM and SIGINT shutdown.
- Subsequent clean restart.
- Disposable resource cleanup.

#### Environment preservation

Following worker concurrency verification:

- Auth accounts: 4.
- Workspaces: 2.
- Saved runs: 3.
- Private storage objects: 1.
- Completed deletion jobs: 2.
- Temporary worker credentials revoked.
- Synthetic concurrency job removed.

Existing physical Paper B document was independently verified
before socket implementation changes.

No production deployment, paid AI execution or production
credentials were used for this milestone.

#### Verification boundaries and remaining work

- Worker interruption testing used the actual restricted database
  adapter, not the complete deletion worker runtime.
- Lease expiration was simulated through a timestamp update.
- Concurrent claiming was verified at the database level, not
  concurrent physical storage cleanup.
- Linux socket integration used the actual server launcher with
  a minimal test FastAPI application, not the complete credential-
  dependent cleanup application.
- Full regression used a Python socket connection guard, not a
  complete network sandbox.
- Hard total cleanup deadlines and complete runtime concurrency
  remain unverified.
- Original IPv6 isolation, backup lifecycle, CLI migration lifecycle
  and production credential provisioning remain open.
- Account deletion orchestration and retention policies remain open.

Next action: submit the recovery hardening PR for mentor review.
After merge, reassess remaining ST-03 acceptance requirements
before beginning dependent Paper2Lab ingestion implementation.


### ST-03 deletion worker execution deadlines - 2026-12-23

#### Implementation

- Added a cooperative 120-second deletion job execution budget
  using a monotonic clock.
- Added 11 deadline checkpoints before cleanup operations.
- Expired budgets use the existing worker_timeout error code
  and durable retry policy.
- Added an independent subprocess supervisor with a
  150-second timeout.
- Supervisor timeout returns exit code 124.
- Normal worker exit codes are propagated.
- Unsafe worker environments are rejected before launch.
- No automatic supervisor restart or direct storage fallback.

#### Supervised worker entry point

From services/studio/api, with the existing restricted worker
environment and private cleanup transport configured:

    python -m app.deletion_worker_supervisor

Use this entry point for supervised execution.
Direct invocation of app.deletion_worker_runtime does not
provide the independent process timeout.

#### Verification evidence

- Existing worker tests: 16 passed.
- Dedicated cooperative deadline tests: 15 passed.
- Dedicated supervisor tests: 12 passed.
- Combined worker regression: 43 passed.
- Actual isolated Linux subprocess verification: 6 checks passed.
- Synthetic blocked subprocess terminated and reaped in 2.00s.
- Timeout exit code, normal completion and failure propagation
  verified using real subprocess execution.
- Full backend regression: 963 passed, 1 existing
  StarletteDeprecationWarning, 11.69 seconds.
- Git diff formatting verification passed.

#### Verification boundaries

- The 120-second cooperative and 150-second supervisor limits
  are provisional local engineering defaults, not approved
  production service targets.
- Cooperative deadlines cannot interrupt an in-flight operation.
- Linux verification used a synthetic blocked subprocess and
  a shortened two-second timeout.
- Complete credential-dependent runtime interruption and
  concurrent physical cleanup remain unverified.
- Supervisor termination does not guarantee cancellation of
  an operation already dispatched to the trusted cleanup service.
- Interrupted durable jobs rely on existing lease recovery.
- The Python network connection guard is not a complete sandbox.
- No production deployment, credentials or paid AI calls used.

#### Remaining prerequisites

- Account deletion orchestration and retention policies.
- Local migration and rollback lifecycle.
- Workspace-scoped retrieval/cache verification.
- Complete runtime concurrency and remote cleanup deadlines.
- Original local-stack IPv6 isolation.
- Backup lifecycle and production credential provisioning.
- Outstanding ST-04 gateway requirements.

Next action: submit execution deadline improvements for mentor
review, then continue mandatory local acceptance requirements.


### ST-03 migration lifecycle and logical backup recovery - 2026-12-25

Status: Verified local migration execution, atomic failure recovery,
logical backup restoration, and restored workspace isolation.
Destructive CLI rollback remains unsupported by the tested sequence.

#### Test environment

- Supabase CLI 3.6.0, pinned and executed offline.
- PostgreSQL 17.12.
- Dedicated disposable migration project and database volume.
- Separate database port 55322.
- All 33 original SQL migrations copied and SHA-256 verified.
- Original development database and migration files preserved.
- No production migrations or paid provider execution.

#### Fresh migration execution

- All 33 migrations applied successfully using the Supabase CLI.
- Migration history matched all 33 source migration versions.
- All five Studio tables had row-level security enabled.
- Four restricted Studio roles had LOGIN, SUPERUSER, BYPASSRLS,
  CREATEDB and CREATEROLE disabled.
- Workspace owner foreign key used validated ON DELETE RESTRICT.
- Local CLI migration history connectivity succeeded.

#### Atomic migration failure and recovery

- Added a temporary migration outside the original repository.
- Created a probe table and inserted a synthetic record.
- Raised an intentional PostgreSQL exception.
- CLI returned exit code 1 with the expected SQLSTATE P0001.
- Probe table and failed migration history entry were absent.
- Original 33 migration history entries remained intact.
- Corrected the temporary migration and reapplied successfully.
- Migration history increased to 34 entries.
- Repeated migration execution did not duplicate the record.

#### Destructive CLI rollback limitation

- Tested migration down --last 1 on the disposable database.
- CLI reset and replay failed at the private storage migration.
- PostgreSQL reported duplicate bucket ID with SQLSTATE 23505.
- The existing studio-private bucket survived the reset.
- Only five migration history entries and two Studio tables remained.
- Storage policies were absent after the failed reset.
- Four custom PostgreSQL roles also survived the reset.
- Duplicate role creation is a potential additional replay conflict,
  not an independently observed failure.
- Do not use destructive CLI rollback as a data-preserving recovery
  procedure for this migration sequence.
- Previously merged migration files were not modified.
- The empty disposable database was explicitly recreated.
- All 33 original migrations then applied successfully again.

#### Logical backup and restoration

- Created two synthetic Auth users using SQL fixtures.
- Automatic provisioning produced two active personal workspaces
  and two owner memberships.
- Created two synthetic saved experiment records.
- Captured ordered JSONB snapshots of users, workspaces, memberships,
  saved runs, retention policies, deletion jobs and migration history.
- Generated a PostgreSQL custom-format backup using pg_dump.
- Backup size: 434755 bytes.
- Verified archive readability and SHA-256 integrity.
- Restored using pg_restore with exit-on-error and single-transaction
  into a separate database within the same disposable instance.
- Restored snapshot exactly matched the captured baseline.
- Source database snapshot remained unchanged.
- Both databases retained two users, two workspaces, two memberships,
  two saved runs and all 33 migration history entries.

#### Restored security verification

- Compared Studio table metadata, Studio and Storage policies,
  Studio constraints and Studio function definitions and ACLs.
- Compared security configuration matched exactly.
- All five Studio tables retained row-level security.
- SQL role simulation confirmed workspace A could access its own
  saved run but not workspace B's run.
- Equivalent workspace B isolation checks passed.
- Direct Auth user deletion was rejected by a foreign key violation.
- Both source and restored data snapshots remained unchanged.

#### Regression and environment shutdown

- Full Studio backend regression suite: 963 passed.
- One existing Starlette deprecation warning.
- Execution time: 15.52 seconds.
- Python socket connection guard used during regression testing.
- Original 33 migration files remained unchanged.
- Disposable containers stopped successfully.
- Disposable database volume and verified backup preserved locally.
- No active listener detected on temporary port 55322.
- Original six Supabase services remained running.
- Backup archives and synthetic data snapshots excluded from Git.

#### Remaining limitations

- Destructive CLI rollback failed and is not considered verified.
- Logical restoration used the same PostgreSQL instance and shared
  cluster roles and installed extension binaries.
- Independent-server disaster recovery remains unverified.
- Physical storage-file backup and restoration remain unverified.
- Synthetic users and saved runs were created directly through SQL.
- Restored isolation was tested through SQL role simulation, not
  through a complete authenticated API flow.
- Docker published the temporary database port on IPv4 and IPv6.
- Active inbound firewall protection was inspected, but external
  network isolation was not independently verified.
- Python socket guarding is not a complete network sandbox.
- Production activation and broader account recovery and deletion
  requirements remain separate outstanding work.
- ST-03 is not marked fully complete by this verification milestone.
