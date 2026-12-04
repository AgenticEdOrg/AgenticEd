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

## Scenario files (shared, InferenceLab)

`createScenario` / `parseScenario` in packages/experiment-core/src/scenario.ts.
Format `agenticed-studio-scenario`, formatVersion 1. Files hold inputs and
metadata only; results are recomputed on import. A new major experiment version
refuses older files; a minor bump still loads them. Pages opt in through the
`scenario` prop of ExperimentFrame.

## Extension boundaries

CL-01 implements full attention; it may reuse the controls/table but must supply
its own Q/K/V engine, schemas and fixtures. IL-01 supplies memory units/formulas.
Neither is marked complete by this small foundation example. The shell currently
loads one shared bundle; split experiments/libraries lazily as the catalog grows.
The API-client directory remains reserved; no gateway or credential flow exists.
