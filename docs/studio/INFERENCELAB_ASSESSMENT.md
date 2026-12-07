# InferenceLab assessment and proposed decisions (IL-00)

Status: PROPOSED, pending maintainer review, 2026-12-03. Nothing here is approved
by the act of writing it. Scope: IL-01 to IL-06 in
[INFERENCELAB_PLAN.md](INFERENCELAB_PLAN.md). Shared architecture is already in
[ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md) and is not changed.

## 1. Repository assessment

Baseline on upstream/main 06614ce, Windows 10, Node 24.14.1, installed Chrome,
before any change on this branch:

| Command | Result |
|---|---|
| `npm.cmd run check:studio` | Passed: types, 8 unit tests, build, 3 route checks; 1 skipped (published-folder check needs prepare:studio) |
| `npm.cmd run test:baseline` | 5 passed |
| `npm.cmd run test:e2e` | 32 passed, 1.6 minutes |

Shipped JavaScript was 101.73 KB gzip (Vite figure); the test limit is 250 KB.
There were no pre-existing failures.

Reusable today: experiment-core (Zod schemas, softmax), experiment-registry,
visualization (NumberControl, DataTable, EvidenceBadge, ReferencePanel), the one
Studio shell, the Vite multi-page build, preview server and Playwright setup.

Gaps found by comparing documents with code:

- The registry's `limits` and `visualizationType` fit only softmax. InferenceLab
  needs limits per named parameter. This is small shared work, done first.
- The catalog draws one hard-coded softmax card, and one registry test assumes
  every experiment uses softmax schemas. Both must handle several experiments.
- IMPLEMENTATION_PLAN.md lists a `fixtures` registry field that the code does not
  have. Fixtures live in tests; the field is left to the maintainer.
- No select control, chart, comparison, export, seeded generator or Web Worker
  exists yet.
- The browser suite has a 180 second total limit; baseline used about 96 seconds.

## 2. Proposed architecture

- `packages/experiment-core`: pure math and Zod schemas per topic. The scheduling
  engine is a separate file with no Zod import, so the worker stays small.
- `packages/experiment-registry`: one entry per working experiment, plus presets.
- `packages/visualization`: reusable select, charts, comparison and scenario controls.
- `apps/studio/src/labs/inferencelab`: pages only. No second shell or chart library.
- Pages load lazily (only when opened). Scheduling runs in a browser Web Worker
  (a background thread), so the page stays responsive and runs can be cancelled.
- No backend, network request, credential or new dependency.

Routes, following the existing `/studio/<lab>/<topic>/` convention:
`/studio/inferencelab/gpu-memory/`, `kv-cache/`, `quantization/`,
`prefill-decode/` and `batching/`. Each is a real HTML entry file.

## 3. Prioritized backlog

| Order | Work | Depends on |
|---|---|---|
| 0 | Shared: multi-experiment registry, catalog and lazy pages | ST-02 |
| 1 | IL-01 GPU memory | 0, preset decision |
| 2 | IL-02 KV growth and paging, seeded generator | IL-01 |
| 3 | IL-03 Quantization | 0, number-scheme decision |
| 4 | IL-04 Prefill/decode | IL-01, workload decision |
| 5 | IL-05 Batching | IL-04, scheduling decision |
| 6 | IL-06 Save/export/import, links, qualification | IL-01 to IL-05 |

## 4. Risks

| Risk | Mitigation |
|---|---|
| A reader treats a modeled time as a benchmark | Evidence badge, "modeled lower bound, not a measurement", assumptions on every page |
| A reader treats an estimate as "it will fit" | No fit verdict; overhead separate; warning beside any budget comparison |
| Wrong math | Hand-worked or independent fixtures, required 512 MiB case, property tests |
| Browser freeze | Hard input caps, event cap, worker and cancel |
| Hostile imported file | Size cap, strict schema, results recomputed and never read from the file |
| Bundle growth | Lazy pages, worker without Zod, existing budget test |
| Preset goes stale | Every preset shows source URL and access date; values stay editable |

## 5. Acceptance criteria

Each card's Checks and Done lines, plus: check:studio, test:baseline, test:e2e and
`git diff --check` pass; bundle within budget; every chart has a table; controls
work by keyboard; invalid input hides stale results; no API calls; no Academy
change. Independent scientific review cannot be self-certified, so tasks stay
`implemented; verification pending` until a reviewer signs off.

## Proposed decisions (pending maintainer review)

| ID | PROPOSED decision | Reason |
|---|---|---|
| IL-D01 | Two presets: Qwen2.5-7B-Instruct and Qwen2.5-0.5B-Instruct. Shape from the publisher's config.json; parameter count from the model card (rounded by the publisher). Also a generic example marked "example values, not a real model". | Official and readable without an account |
| IL-D02 | Compute and bandwidth are generic, editable numbers. No vendor hardware preset. | No hardware datasheet was verified |
| IL-D03 | Integers: symmetric, per-tensor, absmax scale by default; INT8 [-127, 127], INT4 [-7, 7]; round half to even; optional user clip threshold; scale stored as FP32 (4 bytes), counted separately. | The same limits on both sides keep zero exact. This is narrower than the [-128, 127] and [-8, 7] grid in the cited paper |
| IL-D04 | FP32/FP16/BF16: one direct rounding from the typed 64-bit value, nearest with ties to even, overflow to infinity shown explicitly. | Avoids rounding twice |
| IL-D05 | All-zero vectors use scale 1 and code 0. If the FP32 scale underflows to zero, all codes are 0 and the page says so. | Avoids dividing by zero |
| IL-D06 | Paging: default 16 tokens per block, lowest free block first. First-come admission only when the worst-case block need of all admitted requests fits the pool; blocks are still allocated lazily. No prefix sharing, sliding window, swapping or preemption. | Cannot deadlock, easy to explain |
| IL-D07 | Work model: 2 floating-point operations per parameter per token; each pass reads all weights once; decode also reads the KV cache; both phases write new KV entries. Time = max(compute time, memory time) + separate overhead. First output token comes from prefill. | Simple, checkable by hand, limits are listed |
| IL-D08 | Scheduling: iteration time = overhead + prefill tokens x cost + decode tokens x cost. First-come order, no preemption. Static waits for a full batch; dynamic also starts after a timeout; continuous admits at every iteration boundary. | Written definitions make results repeatable |
| IL-D09 | Caps: 500 requests, 4,096 tokens per request (prompt plus output), 200,000 simulated events per policy. | Keeps the browser responsive |
| IL-D10 | Random numbers: a small seeded generator (mulberry32) in the repository; not for security. | Same seed gives the same workload; no dependency |
| IL-D11 | Local saves use `agenticed:studio:inferencelab:` keys, only when the user presses Save. | Reserved namespace; Academy keys untouched |
| IL-D12 | Playwright `globalTimeout` raised from 180 s to 600 s; still one worker; per-test 30 s limit unchanged. Added 2026-12-07 after merging ConceptLab. | The merged suite (78 tests) needs about 4-5 minutes; no test is skipped or loosened |

Open for the maintainer: name a scientific reviewer and an operational owner;
confirm or replace IL-D01 to IL-D12; decide when to run `prepare:studio`.

## Sources opened on 2026-12-03

- Qwen2.5-7B-Instruct [config](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/raw/main/config.json) and [model card](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct): 28 layers, 28 heads, 4 KV heads, hidden size 3584, 7.61B parameters.
- Qwen2.5-0.5B-Instruct [config](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/raw/main/config.json) and [model card](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct): 24 layers, 14 heads, 2 KV heads, hidden size 896, 0.49B parameters.
- [GQA](https://arxiv.org/abs/2305.13245), [MQA](https://arxiv.org/abs/1911.02150), [PagedAttention](https://arxiv.org/abs/2309.06180), [quantization white paper](https://arxiv.org/abs/2106.08295), [BFLOAT16 study](https://arxiv.org/abs/1905.12322).
- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102), [Roofline report](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.html), [LLM inference survey](https://arxiv.org/abs/2402.16363), [Orca](https://www.usenix.org/conference/osdi22/presentation/yu).
- [NIST binary prefixes](https://physics.nist.gov/cuu/Units/binary.html), [PyTorch dtypes](https://docs.pytorch.org/docs/2.15/tensor_attributes.html), [KV cache explanation](https://huggingface.co/docs/transformers/en/llm_tutorial_optimization).

Abstract pages were read for most papers, not every full text. Head dimension in
both presets is hidden size / attention heads (64 for 0.5B, 128 for 7B), a derived value.
