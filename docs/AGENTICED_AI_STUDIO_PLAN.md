# AgenticEd AI Studio — canonical requirements brief

Provenance: reconstructed on 2026-12-02 from the full original brief read earlier
in this conversation. The original workspace file disappeared and was not found
in either local repository's Git history. This is a faithful requirements recovery,
not a claim of byte-for-byte recovery. Subsequent lab plans elaborate this brief;
explicit narrowing remains subject to the decisions listed in docs/studio/README.md.

## Vision and repository-first approach

Extend AgenticEd Academy with three connected products: ConceptLab (understand),
InferenceLab (optimize), Paper2Lab (explore research). Serve learners, engineers
and researchers through original interactive experiments. Market differentiation
is a hypothesis to validate, not a proven novelty claim. Production-quality
bounded workflows are the standard, rather than static demonstration screens.

Inspect existing architecture, routes, branding, deployment, authentication and
reusable content. Preserve existing behavior; no unnecessary platform rewrite.
Propose architecture, API contracts, structure, dependencies, risks and acceptance
before implementation. Suggested routes are /studio/ and its three lab subpaths.
Implementation happens in authorized small increments with tracker evidence.

## ConceptLab

Each experiment needs objectives, concise explanation, interactive controls,
visualization, mathematics, practical example, assessment and references.
Prefer deterministic validated calculations.

Launch requirements:
- Tokenization: custom text, real tokens/IDs, comparison, counts, optional costs.
- Embeddings: text vectors, cosine/Euclidean metrics and 2D projection with
  limitations; distinguish real embeddings from illustrative vectors.
- Attention: Q/K/V, scaled dot products, softmax, causal masks, editable inputs,
  heatmaps and multi-head explanation.
- Generation: next-token probabilities, greedy, temperature, top-k and top-p;
  label synthetic distributions.

Later: transformer encoder/decoder flow, residuals/normalization/feed-forward,
sinusoidal/learned/RoPE positions, fixed/recursive/semantic chunking, vector search,
keyword/semantic/hybrid retrieval and reranking with precision/recall, and a RAG
pipeline exposing grounding/failure cases. AI-generated explanations map to
validated visualization templates; never execute generated frontend code.

## InferenceLab

Separate simulations from live execution. No GPU or API credentials are required
for deterministic launch simulations:
- GPU memory: model parameters, precision, layers, KV heads, head dimension,
  batch/sequence/cache precision; separate weights, KV and explicit overhead.
- Prefill/decode: matrix-matrix versus matrix-vector work, compute/memory
  bottlenecks, arithmetic intensity, TTFT and inter-token latency assumptions.
- KV cache: growth, MHA/GQA/MQA, paged allocation and fragmentation.
- Quantization: FP32/FP16/BF16/INT8/INT4, numerical error and memory savings;
  downstream quality is a claim only when actually measured.
- Batching: static/dynamic/continuous scheduling and queue/latency/throughput.

Weight bytes = parameters * bits / 8. KV bytes = 2 * layers * KV heads * head
dimension * total cached tokens across requests * bytes per cache element.
Quantization metadata, runtime and allocator overhead are separate; estimates do
not guarantee fit. Record units and model/engine/hardware/workload versions.

Later: FlashAttention/tiling/memory hierarchy, roofline limits, live streaming
TTFT/TPOT/inter-token/end-to-end latency, token counts and throughput, API versus
self-hosted cost. Hardware telemetry only when available. Prioritize NVIDIA
NIM/Nemotron adapter design, then TensorRT-LLM, CUDA/PyTorch and Triton as justified.
API access does not imply dedicated GPU resources or hardware metrics.

## Paper2Lab

Ingest PDFs and arXiv/open-access URLs respecting access rights. Extract metadata,
sections, equations, tables, figures, references and page provenance. Explain
problem, motivation, methods, architecture, mathematics, datasets, metrics,
results and limitations with source evidence or insufficient-evidence status.

Map prerequisites to ConceptLab and engineering questions to InferenceLab using
shared IDs. Provide cited retrieval-backed Q&A, safe structured diagrams/plots/
heatmaps and clear distinctions between source figures and explanatory graphics.
Treat uploaded content as untrusted data, not agent instructions.

Launch includes ingestion, grounded explanations/Q&A, prerequisites, cross-lab
links and illustrative Python/notebook downloads with objectives, dependencies,
data requirements, parameters, metrics and reproduction steps. No claim of
reproduction without validation. Arbitrary code execution is not required.

Later: multi-paper comparisons under comparable conditions and research-gap
hypotheses distinguished from documented limitations. No invented citations or
novelty claims. Future execution requires isolated workers, restricted network,
approved dependencies, temporary storage, quotas and no host credentials or
privileged containers. Never execute generated code on the application server.

The detailed plan proposes narrower initial PDF support. That scope change is
explicitly pending approval; this recovered brief retains the broader requirement.

## Shared systems and AI access

Prefer the existing stack; initial technology candidates included React/Next.js,
TypeScript, D3/Plotly, KaTeX, React Flow, Python/FastAPI/Pydantic, Docling/PyMuPDF,
PostgreSQL/object storage and an existing or Qdrant vector store. These were
proposals, not mandatory dependencies. Use LangGraph, Docker, workers or Redis
only where justified. Current decisions are recorded separately.

Share visualization, inference simulation, research and experiment engines.
Registry includes ID/version/lab/title/description/difficulty/prerequisites,
parameter schema, execution and visualization types, objectives and references.
Validate schemas and version experiments; provide reusable controls, matrices,
heatmaps, plots, diagrams, animations, code, citations, assessments and errors.

Anonymous core labs work without provider setup. Authenticated managed AI uses
server-side credentials, configurable providers/models, user rate/token/cost
limits and global caps. BYOK uses approved providers, initially NVIDIA and
OpenAI-compatible adapters; broader providers follow demand. Validate/replace/
remove keys; prefer session-only server custody. Persistent keys require consent,
managed encryption and isolation. No keys in browser storage, URLs or logs and
no silent fallback from BYOK to platform funding.

One shared gateway owns credential resolution, capability-based routing,
streaming, structured outputs, embeddings, timeouts/retries/errors and usage.
Usage dashboard separates funded/BYOK, tokens, requests, estimated costs and
remaining allowances. Admin controls providers, models, document/token limits,
quotas, budgets, flags and compute limits. Illustrative original quotas (10
explanations, 2 paper analyses, 10 questions and 2 notebooks per day) are not
approved operating limits; validate actual cost. Local simulations have no model
charges. GPU compute has separate quotas/budgets. No dependency on NVIDIA credits.
Optional local inference later needs an approved connection mechanism, not
unrestricted server-side URL access. Free launch with limited AI; paid plans later.

## UX, security and quality

Preserve AgenticEd branding; responsive light/dark layouts, keyboard access,
accessible colors and reduced motion. Catalog/search/filter by prerequisites and
difficulty; explanation, visualization, controls and expandable math/code/results/
references. Prominently label simulation versus measurement.

Server-only secrets, tenant isolation, safe uploads/parsing, SSRF controls,
retention/deletion, rate/cost/compute limits, schema validation, injection defenses,
sanitized output and redacted logs are required for relevant features. Test math
with reference fixtures/units/bounds; API contracts, accessibility, retrieval,
grounding, security and cross-lab journeys. Use golden papers and Playwright.

## Delivery and acceptance

Foundation before labs; four ConceptLab and five InferenceLab launch experiments;
gateway and identity before AI-dependent Paper2Lab work. NVIDIA live integration
depends on access; advanced personalization/comparison/execution comes later.
Release qualification includes security, performance, accessibility, regression,
documentation and user feedback. The earlier eight-week parallel prototype
schedule was illustrative, not a production commitment.

Launch acceptance: three integrated labs, validated interactive experiments,
grounded paper workflow, cross-lab navigation, accessible UI, explicit evidence
labels, secure managed/BYOK usage and quotas, documented setup/deployment, and
preserved Academy functionality. No paid subscriptions, dedicated GPU provisioning
or arbitrary execution are prerequisites for deterministic functionality.

Maintain requirements, architecture, implementation, registry/API, security,
testing, NVIDIA integration and contributor documentation as applicable, without
conflicting copies. Follow workspace AGENTS.md. Paid provisioning, production
data changes and public deployment require explicit approval.
