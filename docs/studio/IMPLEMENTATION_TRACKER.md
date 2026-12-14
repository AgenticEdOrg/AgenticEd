# AI Studio implementation tracker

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
