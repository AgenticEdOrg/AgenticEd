# Shared experiment contracts — ST-02

Implemented source: packages/experiment-core/src/index.ts (runtime schemas/math),
packages/experiment-registry/src/index.ts (validated metadata), and
packages/visualization/src/index.tsx (reusable presentation components).

## Definition contract

Registry entries have ID, semantic version, lab, title/description, difficulty,
concept/prerequisite IDs, objectives, execution and evidence types, visualization,
parameter/result JSON Schema, default parameters, limits, units, assumptions,
references, review status and a concrete Studio route. IDs and routes are unique.
Only working entries belong to the experiment catalog. Planned lab topics are
separate metadata, not inert experiment links.

Execution is browser/server/provider. Evidence is illustrative/simulated/measured.
Those are independent axes; running on a server would not make a result measured.
Scientific review is explicit: the foundation is reference-tested, not independently
reviewed. Shared fields are validated at module load and in tests. Each new
experiment adds its own parameter/result runtime schemas and default-fixture test.

JSON Schema exports describe transportable structural constraints. Cross-field
refinements (for example, checking that probabilities agree with their total)
must also run through the source runtime schemas; JSON Schema alone does not
encode every mathematical invariant. Metadata does not execute arbitrary code.

## Implemented example

| Field | Value |
|---|---|
| ID / version | scores-to-probabilities / 1.0.0 |
| Route | /studio/conceptlab/softmax/ |
| Input | Strict object with scores: exactly three finite numbers, each -20 to 20 |
| Defaults | [2, 1, 0] |
| Output | Maximum, shifted scores, exponential weights, denominator, probabilities and total |
| Math | p_i = exp(s_i - max(s)) / sum_j exp(s_j - max(s)) |
| Units | Dimensionless scores/weights/probabilities; temperature fixed at 1 |
| Evidence / execution | Illustrative user scores; deterministic browser calculation |
| Persistence | None for scores; reset on refresh; only theme preference is saved |

softmax accepts unknown input and rejects invalid shape, strings, nonfinite values,
out-of-range values and unknown fields. It uses maximum subtraction for stability.
Output validation requires probabilities in [0,1], denominator in [1,3], and a
sum of one within 1e-12, consistent with the returned probability entries.

Reference: Goodfellow, Bengio and Courville,
[Deep Learning, section 6.2.2.3](https://www.deeplearningbook.org/contents/mlp.html).
Independent fixtures include equal scores -> thirds, [ln(2),0,0] -> [1/2,1/4,1/4],
and numerical constants for [2,1,0]. Tests also check shift/permutation invariance.
Displayed values are rounded; this is neither live model output nor a benchmark.

## InferenceLab: gpu-memory 1.0.0

| Field | Value |
|---|---|
| Route | /studio/inferencelab/gpu-memory/ |
| Input | Strict object; integer bounds in memoryLimits; weight bits 32/16/8/4; cache bytes 4/2/1; attention heads divisible by KV heads; total must stay below 2^53 bytes |
| Math | weight bytes = parameters x bits / 8; KV bytes = 2 x layers x KV heads x head dim x total cached tokens x bytes per element |
| Output | Weight, KV, metadata, overhead and total bytes; KV bytes per token/request; MHA/GQA/MQA; optional budget ratio |
| Evidence | Illustrative inputs, exact browser calculation; registry limits use the per-parameter form |

Fixtures: 512 MiB reference, GB/GiB, INT4 half bytes, zero workload, linear
scaling, head-type labels, invalid inputs and the Qwen2.5-7B per-token hand check.

## InferenceLab: kv-cache-paging 1.0.0

Route /studio/inferencelab/kv-cache/. Strict input in pagingLimits plus an
optional fixed `requests` list; GQA KV heads must divide attention heads.
Engine: createPagingState / advancePaging (pure, immutable steps, 8,000-step cap);
pagingTotals reports logical, allocated, unused tokens and used/free blocks.
Evidence: simulated. Fixtures: hand-worked trace, paging contract, invariants.

## InferenceLab: quantization 1.0.0

Route /studio/inferencelab/quantization/. Input: `values` (1 to 32 numbers,
|x| <= 1e39) and `clipThreshold` (positive number or null for absmax). Output: a
list of five format results. Float formats round once from the 64-bit input,
ties to even; INT formats are symmetric per-tensor with an FP32 scale (4 bytes).
Evidence: illustrative inputs, exact calculation; not model quality.

## InferenceLab: prefill-decode 1.0.0

Route /studio/inferencelab/prefill-decode/. Input bounds in prefillLimits.
Prefill FLOPs = 2 x P x B x S; decode step FLOPs = 2 x P x B. Bytes: weights once
per pass plus KV reads/writes. Stage time = max(compute, memory) with
efficiencies; overheads added once. Evidence: illustrative, analytic model.

## InferenceLab: batching 1.0.0

Route /studio/inferencelab/batching/. Input bounds in batchingLimits (caps
IL-D09). One seeded workload (Poisson arrivals, uniform lengths) or a fixed
request list goes through static, dynamic and continuous batching. Iteration
time = overhead + prefill cost x new prompt tokens + decode cost x generating
requests. Every policy keeps arrived = completed + dropped + queued + running.
Engine without Zod in batching-engine.ts runs in a Web Worker; runBatching()
validates and runs all three for tests. Evidence: simulated.

## Glossary (shared)

`glossary` in packages/experiment-registry/src/glossary.ts holds short plain-English
definitions (definitions only, no figures needing citations). Pages show them with
the `Term` toggletip; inside a `TermArea` the definition opens below the block.

## Scenario files (shared, InferenceLab)

`createScenario` / `parseScenario` in packages/experiment-core/src/scenario.ts.
Format `agenticed-studio-scenario`, formatVersion 1. Files hold inputs and
metadata only; results are recomputed on import. A new major experiment version
refuses older files; a minor bump still loads them. Pages opt in through the
`scenario` prop of ExperimentFrame.

## Implemented: attention (CL-01)

| Field | Value |
|---|---|
| ID / version | attention-qkv / 1.0.0 |
| Route | /studio/conceptlab/attention/ |
| Source | packages/experiment-core/src/attention.ts (engine, schemas); registry entry attentionExperiment |
| Input | Strict object: queries, keys, values (1-4 rows, 1-4 columns, entries -10 to 10) and mask {none, causal, custom allowed[n][n]} |
| Dimension rules | Q, K, V have the same number of rows (self-attention); Q and K share d_k; V may use another d_v; every matrix rectangular; custom mask is n x n |
| Defaults | Q = K = [[1,0],[0,1],[1,1]], V = [[2,0],[0,2],[1,1]], no mask |
| Output | scale, raw scores, scaled scores, allowed mask, masked scores (null = -inf), row maxima, exponentials, weights, row sums, row status, output |
| Math | A = softmax(Q K^T / sqrt(d_k) + M) V, M = 0 (allowed) or -inf (masked) |
| Units | Dimensionless entries, scores, weights and outputs |
| Evidence / execution | Illustrative user matrices; deterministic browser calculation; no learned projections or trained model |
| Persistence | None for matrices; reset on refresh |

Stable softmax subtracts each row's largest allowed score. Masked positions get
exactly zero weight. **Fully masked rows** (reachable only with a custom mask)
have no position to attend to; softmax over an empty set is undefined, so the
engine returns zero weights, a zero output vector and rowStatus "fully-masked",
and the interface labels the row. It never divides by zero or substitutes a
uniform distribution. The result schema enforces: weights in [0,1], zero weight
on every masked position, normalized rows summing to one within 1e-12, and zero
weights/output for fully masked rows. Displayed values are rounded.

Independent fixtures: scaling turns 2 ln 2 into ln 2 (weights 2/3, 1/3); equal
scores under a causal mask average only visible values (outputs 3, 4.5, 6);
default weights/outputs compared with values computed separately in Python; 300
seeded random cases compared with a naive reference implementation; permuting
key/value rows; extreme scores of +/-200; fully masked rows; dimension, range,
type, mask-shape and unknown-field rejection.

References: Vaswani et al. 2017, [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
sections 3.2.1-3.2.3; Jurafsky and Martin, [Speech and Language Processing](https://web.stanford.edu/~jurafsky/slp3/)
(Transformers chapter); Goodfellow et al., [Deep Learning 6.2.2.3](https://www.deeplearningbook.org/contents/mlp.html).
Scientific review: **not done** (reference-tested only).

Shared components added for it: MatrixEditor (labelled numeric inputs per cell)
and Heatmap (a real table with printed values; shading only repeats the numbers;
null renders as a labelled masked cell; plain-table toggle removes shading).
Registry entries now map to runtime contracts through experimentContracts.

## Implemented: tokenizer comparison (CL-02)

| Field | Value |
|---|---|
| ID / version | tokenizer-comparison / 1.0.0 |
| Route | /studio/conceptlab/tokenizers/ |
| Source | packages/experiment-core/src/tokenizer.ts; apps/studio/src/labs/conceptlab/tokenizer.worker.ts; vite.config.ts asset plugin |
| Input | Strict object { text: string, at most 2,000 UTF-16 units } |
| Tokenizers | OpenAI "gpt2" (50,257 entries) and "o200k_base" encodings, from js-tiktoken 1.0.21 (MIT; lockfile integrity sha512) |
| Artifacts | Built as dist/tokenizers/<id>-<sha256 prefix>.json (gpt2 545 KB, o200k_base 2.3 MB uncompressed); SHA-256 pinned at build and verified in the worker before use |
| Output | Token IDs, per-token UTF-8 bytes and byte ranges, decoded text or null for partial characters, code points, graphemes, UTF-16 units, UTF-8 bytes |
| Evidence / execution | Real tokenizers on user text; deterministic; runs in a browser worker; text never leaves the tab |
| Persistence | None |

Special tokens: typed text is encoded with no allowed and no disallowed special
tokens, so "<|endoftext|>" is tokenized as ordinary text (same as Python tiktoken
with disallowed_special=()). Cost: optional arithmetic tokens x user-entered price
per million, with user-entered date and provider; nothing built in, not an invoice.

Failure states: download error (HTTP or network), integrity mismatch, worker
crash and user cancellation each show a labelled message with Retry/Load again.
Results are only shown for the exact text they were computed from.

Reference fixture: tests/studio/fixtures/tokenizer-reference.json, produced by
OpenAI's Python tiktoken 0.14.0 (Python 3.14.0) for 15 texts covering empty
text, punctuation, whitespace, precomposed and combining accents, emoji with a
skin-tone modifier, Japanese, Cyrillic, Arabic, digits, code, special-token text
and a long word. Unit tests require identical IDs from the browser adapter and
check that token bytes reproduce the UTF-8 text exactly. Scientific review: not done.

## Implemented: decoding and sampling (CL-03)

| Field | Value |
|---|---|
| ID / version | decoding-sampling / 1.0.0 |
| Route | /studio/conceptlab/sampling/ |
| Source | packages/experiment-core/src/sampling.ts |
| Input | Strict object: 2-8 distinct token labels (1-12 chars), one logit each (-20..20), temperature 0..5, topK integer 0..n (0 = off), topP in (0, 1] (1 = off), seed 0..2^32-1, draws 1..1000 |
| Filter order | temperature -> softmax -> top-k -> top-p (on the top-k-renormalized mass, smallest prefix reaching p, at least one token) -> renormalize -> sample |
| Greedy / ties | T = 0 is greedy: probability 1 on the highest logit; ties go to the earliest token. Top-k ties also keep the earlier token |
| Sampling | Mulberry32 seeded generator, inverse CDF in token order; counts and the first 50 draws |
| Output | Mode, greedy index, probabilities after temperature, per-token filter status, final probabilities, counts, sequence |
| Evidence / execution | Synthetic logits typed by the user (labelled on the page and in the chart caption); deterministic browser calculation |
| Persistence | None (saved runs live in the page until reload) |

Result schema enforces: final and temperature probabilities sum to one within
1e-12; removed tokens have exactly zero probability and are never drawn; counts
add up to the number of draws. Independent references: Mulberry32 outputs for
seeds 42 and 0 and softmax probabilities at T = 1 and 0.5, computed in Python.
Scientific review: not done.

## Implemented: embedding similarity and projection (CL-04)

| Field | Value |
|---|---|
| ID / version | embedding-similarity / 1.0.0 |
| Route | /studio/conceptlab/embeddings/ |
| Source | packages/experiment-core/src/embeddings.ts; data/embeddings-all-minilm-l6-v2.json |
| Dataset | 16 sentences written for this lab (7 topics, 6 paraphrase pairs), real 384-d vectors from Xenova/all-MiniLM-L6-v2 (ONNX of sentence-transformers/all-MiniLM-L6-v2, Apache-2.0), revision 751bff37182d3f1213fa05d7196b954e230abad9, Transformers.js 4.3.2, fp32, mean pooling, not normalized; model file SHA-256 recorded (onnx/model.onnx 759c3cd2...) |
| Shipping | Build emits dist/embeddings/all-minilm-l6-v2-<sha256 prefix>.json (74 KB, 33 KB gzip); SHA-256 pinned at build and verified in the browser before use |
| Input (selection) | Strict { a, b: curated sentence IDs, normalize: boolean } |
| Comparison | Cosine (null for zero vectors), Euclidean (raw or unit vectors), norms; vectors must share one model space and dimension |
| Projection | 2D PCA by deterministic power iteration on the Gram matrix with deflation; sign fixed by the largest-magnitude loading; explained variance per axis; Pearson correlation of pairwise distances before/after |
| Evidence / execution | Measured (real model outputs computed once offline); browser calculation |
| Custom text | Not available. Approving an in-browser model (~25 MB) or a gateway path is a maintainer decision; no random or illustrative vectors are substituted |

The page always shows the original 384-d values next to the map and states the
share of variance kept (25.7% raw, 25.9% normalized) and the distance
correlation (0.61/0.62). Dataset download and integrity failures, and browsers
without fetch/Web Crypto, show explicit messages with Retry.

Reference values: cosine, Euclidean and norms for selected pairs and the PCA
explained variance, distance correlation and first coordinates were computed
separately with NumPy (SVD). Generators are in scripts/studio/reference-data/.
Scientific review: not done.

## Learning journeys and saved work (CL-05)

Source: packages/experiment-registry/src/progress.ts (exported as
@agenticed/experiment-registry/progress), apps/studio/src/shell/progressStore.ts,
ScenarioPanel.tsx and ConceptLabHome.tsx.

- Storage: one localStorage key, `agenticed:studio:conceptlab:v1`, holding
  `{ format: "agenticed-studio-conceptlab", version: 1, scenarios, challenges }`.
  Academy keys are never read or written. Blocked storage disables saving with a
  visible note; experiments keep working.
- Scenario: id, experimentId, experimentVersion, name (1-60 chars), savedAt and
  parameters that must pass that experiment's runtime input contract. Up to 10
  per experiment. A scenario whose experiment major version changed is stale and
  dropped on read or skipped on import.
- Export/import: a JSON file of the same shape plus exportedAt. Import rejects
  non-JSON, other formats, other format versions and files over 200 KB, and skips
  invalid, stale, unknown-experiment and duplicate scenarios with a count.
- Challenges: completion date recorded once per experiment when its challenge
  condition is met; shown on each experiment and on the ConceptLab path.
- Learning path: softmax -> tokenizers -> embeddings -> attention -> sampling,
  with difficulty and concept filters, prerequisites, saved-scenario counts and
  challenge status.
- Cross-lab links (shared concept IDs): attention -> InferenceLab KV cache,
  sampling -> InferenceLab prefill & decode, embeddings -> Paper2Lab grounded Q&A.
  Those labs have no experiments yet, so links go to the lab page, which says so.
  The URL carries only `?from=<registered experiment id>`; anything else is ignored.
  No entered text is ever placed in a URL.

## Extension boundaries

IL-01 supplies memory units/formulas. The ConceptLab catalog shows only
implemented experiments; tokenization, embeddings and generation stay planned. The shell currently
loads one shared bundle; split experiments/libraries lazily as the catalog grows.
The API-client directory remains reserved; no gateway or credential flow exists.
