# InferenceLab implementation plan

Status: proposed, not implementation approval. Depends on
[shared foundation S1](IMPLEMENTATION_PLAN.md); simulations do not depend on S2.

## Executable tasks

Follow the [execution protocol](README.md#how-to-execute-a-numbered-task).
All five launch simulations remain provider/GPU independent. Requirements and
formula contracts below are part of these cards, not optional future polish.

### Task 1 — Build the GPU memory estimator (IL-01)

- Prerequisites: ST-01/ST-02; approved initial model configuration sources.
- Work: implement IL-MEM parameters, pure weight/KV formulas, units and bounds,
  separate metadata/runtime overhead, breakdown chart/table, presets, comparison,
  assumptions and a learning challenge. No guaranteed-fit wording.
- Deliverables: registry/content, calculation module, UI and reference fixtures.
- Checks: 512 MiB KV reference below, GB/GiB conversion, zero/negative/extreme
  inputs, shape constraints and UI recomputation; shared regression baseline.
- Done: editable inputs produce transparent, dimensionally correct estimates.

### Task 2 — Build KV growth and paged allocation (IL-02)

- Prerequisites: IL-01 and reviewed cache/allocation model.
- Work: MHA/GQA/MQA comparison, per-request token growth, block allocation/free,
  logical/allocated/unused memory, bounded step/pause/reset visualization and
  explicit implementation simplifications. Share memory functions with IL-01.
- Deliverables: IL-KV entry, allocation engine, accessible timeline/table and tests.
- Checks: partial blocks, zero/finished requests, fragmentation, head scaling,
  allocation/free invariants, seed/run reset and keyboard controls.
- Done: visible allocation agrees with computed memory throughout request changes.

### Task 3 — Build quantization experiments (IL-03)

- Prerequisites: ST-02; selected rounding, clipping and integer quantization schemes.
- Work: editable vectors, FP32/FP16/BF16 and INT8/INT4 behavior, scales and
  reconstruction, error plots/table, metadata bytes, presets and challenge.
- Deliverables: IL-QUANT math/UI/content with independent format fixtures.
- Checks: representable limits, rounding, clipping, constant/zero-range input,
  metadata accounting and changes to precision controls.
- Done: numerical error and memory trade-offs are correct and never presented as
  measured downstream model quality.

### Task 4 — Build prefill/decode analysis (IL-04)

- Prerequisites: IL-01; approved compute/bandwidth workload model and preset sources.
- Work: input/output lengths, batch and efficiency controls; compute/memory work,
  arithmetic intensity, bottleneck view and modeled timing stages; units,
  assumptions, scenario comparison and concept links.
- Deliverables: IL-PREFILL module, transparent formulas/UI and analytic fixtures.
- Checks: independent compute-bound and bandwidth-bound cases, zero/invalid
  inputs, units, overhead accounting and UI sensitivity to each parameter.
- Done: calculations are inspectable and modeled timing cannot be mistaken for
  live hardware measurement.

### Task 5 — Build batching and queue simulation (IL-05)

- Prerequisites: IL-04 and approved scheduling/service assumptions.
- Work: seeded discrete-event engine, static/dynamic/continuous policies,
  request arrivals/lengths, admission, queues, completion and explicit drops;
  timelines, latency distributions, throughput and comparison; worker cancellation.
- Deliverables: IL-BATCH entry, bounded engine/worker, chart/table UI and fixtures.
- Checks: request conservation, monotonic time, nonnegative waits, identical-seed
  replay, policy examples, warm-up/window accounting and oversized-work rejection.
- Done: all policies operate on the same reproducible workload and report
  incomplete/dropped work honestly without blocking the browser.

### Task 6 — Integrate and qualify InferenceLab (IL-06)

- Prerequisites: IL-01 through IL-05 implemented.
- Work: catalog, shared scenario save/export/import, concept/paper return links,
  scientific review, accessibility, responsive/performance checks and documentation.
- Deliverables: complete five-experiment lab and evidence for release gates below.
- Checks: all scientific fixtures, versioned replay, invalid imports, local use
  without API/GPU, mobile/keyboard tables and legacy regression.
- Done: reviewed deterministic lab passes agreed gates; live benchmarks and GPU
  infrastructure remain outside scope and require later task cards/approval.

## Outcome and experience details

Let engineers investigate memory, latency and throughput trade-offs through
inspectable calculations and reproducible scheduling simulations. Default to
simulation; future measured runs are a distinct mode, never an implicit upgrade.

Journey: select a model/workload preset -> inspect assumptions -> change parameters
-> see intermediate quantities -> compare scenarios -> export a result with seed,
units and versions -> follow the relevant concept or return to a paper.
Users can override presets; each preset cites its configuration source/date.

## Launch backlog

| Priority / ID | Functional scope | Acceptance |
|---|---|---|
| P0 / IL-MEM | Parameters, precision, layers, KV heads, head dimension, active requests, context and cache precision; weights/KV/overhead breakdown | Correct dimensional formulas; GB/GiB explicit; metadata/runtime overhead separate; no guaranteed-fit claim |
| P0 / IL-PREFILL | Prompt/output lengths, batch, compute/bandwidth assumptions; step through prefill/decode, arithmetic intensity and modeled timings | Explain workload approximations, utilization and bottlenecks; modeled TTFT/latency distinct from measurements |
| P0 / IL-KV | Per-request sequence growth, MHA/GQA/MQA, block size, allocation/free animation and fragmentation | Correct KV-head scaling; logical vs allocated tokens visible; chosen paging simplifications documented |
| P0 / IL-QUANT | Editable numeric vectors; FP32/FP16/BF16 and INT8/INT4 demonstrations; scale, clipping, reconstruction, error and bytes | Explicit rounding/quantization scheme and range; handle constant vectors/zero range; metadata costs separate; numerical error is not task quality |
| P0 / IL-BATCH | Seeded arrivals and lengths; static/dynamic/continuous scheduling; timeline, queue and latency/throughput plots | Define each policy, fairness, timeouts, warm-up and service model; conservation and repeatability tests pass |
| P1 | FlashAttention/tiling, extended roofline and API/self-hosted costs | Validated algorithmic assumptions and dated configuration/pricing sources |
| P1, access-dependent | Live NVIDIA adapter and benchmark harness | Approved credentials, budgets and streaming metric validation |
| P2 | TensorRT-LLM, CUDA/PyTorch, Triton and GPU jobs | Justified infrastructure, separate resource quotas and deployment approval |

## Mathematical contract

Ideal weight bytes = parameter count * bits per weight / 8.
Do not imply this covers mixed precision, quantization scales, sparse/MoE runtime
behavior, optimizer state or tensor-parallel replication. Mark unsupported cases.

KV bytes = 2 * layers * KV heads * head dimension *
sum(cached tokens across active requests) * bytes per cache element.
Test 32 layers, 8 KV heads, dimension 128, 4096 total cached tokens and 2 bytes
per element -> 536,870,912 bytes = 512 MiB. Explain optional sliding windows and
prefix sharing only when the implementation actually models them.

Paged allocation uses sum(ceil(tokens per request / block size) * block size).
Report logical payload, allocated payload and unused capacity separately.

Roofline-style bounds compare compute work / compute ceiling with bytes moved /
memory bandwidth. Their maximum is a modeled lower bound under stated assumptions,
not a benchmark prediction. Include efficiency/overheads separately; avoid double
counting. FP16 and BF16 occupy the same bytes but have different numerical formats.

Scheduling is a bounded discrete-event simulation, not wall-clock animation time.
Define request admission, batch timeout, token service cost, preemption policy,
completion, warm-up and observation interval. Report completed work and unfinished
requests; do not hide dropped work to improve throughput.

## Engineering and data

Implement pure versioned simulation modules with worker execution for scheduling.
Share registry, parameter controls, heatmaps, plots, run comparison, export and
citations with ConceptLab. No GPU or provider calls for the five launch simulations.
Limit request count, sequence sizes and simulation duration; provide cancellation.
Presets require reviewed configuration/hardware references. No unsourced vendor
speedups or defaults disguised as measured results.

Each result stores input values, units, seed, model/preset version, assumptions,
execution mode and evidence classification. Local saves work without accounts;
cloud saves depend on shared identity. Never load arbitrary code from a preset.

## Milestones

| ID | Increment | Dependencies | Review gate |
|---|---|---|---|
| I1 | Memory and KV cache | S1, reviewed formulas | Unit fixtures, allocation view, MHA/GQA/MQA comparisons and honest fit warnings |
| I2 | Quantization | Shared numeric visualization | Format/rounding fixtures, reconstruction errors and memory metadata shown |
| I3 | Prefill/decode and batching | I1 plus workload/service model approval | Worker simulation, reproducible timelines, conservation tests and bottleneck explanations |
| I4 | Comparison/release | I1-I3 | Export, scenario comparison, accessibility, cross-lab links and scientific review |

## Live measurement contract (later)

S2 gateway is mandatory. Record provider/model revision where available, engine,
hardware if disclosed, precision, concurrency, prompts/length distribution,
warm-up, sampling, repetitions, timestamps and measurement location.

Client-observed TTFT includes transport/queue overhead. Define end-to-end and
aggregate throughput windows. Streaming chunks may contain multiple tokens;
never call chunk intervals token intervals. TPOT requires a documented token
count and timing definition; mark unsupported metrics unavailable. Distinguish
provider-reported usage from locally estimated tokens. Report failures and sample
sizes, not only successful/fast runs. No hardware telemetry inferred from API keys.

## Verification, risks and decisions

Test units, zero/negative/oversized values, overflow, precision formats, model
shape constraints, allocation/free sequences and deterministic seeds. Scheduler
tests verify submitted = completed + queued + running + explicitly dropped,
nonnegative waits, monotonic time and bounded work. Validate performance models
against independent analytic examples, not invented hardware benchmark numbers.
Playwright exercises parameter changes, pause/reset, cancellation and export.

Release requires five useful simulations, reviewed assumptions/reference fixtures,
no paid dependencies, accessible charts/tables and shared regression/performance
gates. Primary risks are overstated prediction accuracy, unsupported architecture
presets and browser overload; mitigate with model boundaries and workload caps.
Measure completed comparisons and learner interpretation of trade-offs; do not
claim optimization savings without measured evidence.

Open decisions: initial model/hardware presets, numerical schemes, batch service
model, maximum simulated workload and scientific owner. NVIDIA access and funded
benchmarks are optional later decisions, not blockers for deterministic launch.
