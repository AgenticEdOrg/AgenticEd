# ConceptLab implementation plan

Status: proposed, not implementation approval. Depends on
[shared foundation S1](IMPLEMENTATION_PLAN.md).

## Executable tasks

Follow the [execution protocol](README.md#how-to-execute-a-numbered-task).
The detailed experiment requirements later in this plan apply to each task.

### Task 1 — Build the complete attention experiment (CL-01)

- Prerequisites: ST-01/ST-02 complete; this task realizes milestone C1.
- Work: add CL-ATT registry/content, bounded editable Q/K/V inputs, scale/mask/
  stable-softmax/output calculations, step controls, heatmap/table alternatives,
  reset/presets, assumptions, practical example, multi-head explanation and a
  deterministic challenge. Use shared components rather than a new app shell.
- Deliverables: experiment module, math engine, content/references and fixtures
  under the proposed ConceptLab/shared package paths; no provider dependency.
- Checks: independent hand-worked fixture, dimension errors, extreme scores,
  causal masks, fully masked rows and row sums; Playwright input -> output,
  keyboard/reset/mobile behavior; shared baseline regression.
- Done: users can change matrices and inspect every stage with correct results;
  references/units and challenge feedback work. Record scientific-review status.

### Task 2 — Build real tokenizer comparison (CL-02)

- Prerequisites: ST-02; reviewed choice/license of two tokenizer artifacts.
- Work: custom text editor, two actual tokenizer configurations, boundaries/IDs/
  counts, Unicode examples, optional explicit pricing inputs, asset loading and
  worker cancellation/error states; objectives, math/context and challenge.
- Deliverables: CL-TOK entry, pinned artifact metadata/hashes, tokenizer adapter,
  interactive UI and independent reference fixtures.
- Checks: empty text, emoji/non-Latin/combining characters, long-input limit,
  token IDs against reference outputs, asset failure and interaction tests.
- Done: both tokenizers work without API credentials, show actual IDs, and do
  not confuse text counts with full provider chat billing.

### Task 3 — Build decoding and sampling controls (CL-03)

- Prerequisites: ST-02; reuse reviewed probability utilities from CL-01 when useful.
- Work: editable synthetic logits, greedy/temperature/top-k/top-p controls,
  documented filtering order, probability plots/table, seeded repeated samples,
  comparisons, reset and challenge; label synthetic distributions visibly.
- Deliverables: CL-GEN entry, pure sampler, accessible UI and tests/content.
- Checks: normalization, ties, temperature zero, extreme logits, top-k/top-p
  boundaries, seed reproducibility and UI parameter changes.
- Done: controls alter computed probabilities and samples consistently; all
  displayed/exported results disclose their synthetic source.

### Task 4 — Build embedding similarity and projection (CL-04)

- Prerequisites: ST-02; approved embedding artifact/license and custom-text path.
  ST-04 is required only if the chosen custom-text path uses a provider.
- Work: curated real embeddings available without credentials, cosine/Euclidean
  calculations, normalized-vector controls, 2D projection and original-space
  comparison, custom text via the approved local/gateway path, limitations and
  challenge. Handle unsupported devices/download failure explicitly.
- Deliverables: CL-EMB entry, versioned dataset/provenance, model adapter and UI.
- Checks: zero vectors, dimensional mismatch, cosine bounds, distance symmetry,
  independent projection fixtures, compatible model spaces and offline baseline.
- Done: real vs illustrative vectors cannot be confused; custom-text path works
  as approved and projection distortion is explained. No random-vector fallback.

### Task 5 — Connect learning, saved scenarios and cross-lab journeys (CL-05)

- Prerequisites: CL-01 through CL-04; shared concept IDs; ST-03 for cloud saves only.
- Work: catalog/filter/prerequisites, versioned local save/import/export, reset,
  scenario comparison, challenge progress and references; connect available
  inference/paper routes with safe return context. Do not link to nonexistent
  experiments as though they were implemented.
- Deliverables: complete lab navigation/state integration and journey tests.
- Checks: invalid/stale imports, restoration after refresh, unchanged legacy
  progress keys, no private text in URLs, keyboard/mobile cross-lab navigation.
- Done: all four experiments form a coherent usable lab; optional cloud features
  degrade clearly and public local learning stays available.

### Task 6 — Validate and hand off ConceptLab (CL-06)

- Prerequisites: CL-01 through CL-05 implemented.
- Work: close task defects, obtain scientific review, run full math/accessibility/
  responsive/performance suite, finish setup and content-maintenance docs.
- Deliverables: evidence against the release gates below, known limitations,
  reviewer/version record and complete tracker entries.
- Checks: all fixtures, provider-free journey, supported devices and legacy
  regressions; explicitly record unrun tests/reviews.
- Done: all lab acceptance gates pass or task remains verification pending;
  no deployment or subsequent feature work is included.

## Outcome and experience details

Help learners explain how model components behave by changing inputs and
inspecting actual calculations. Support beginners through defaults and guided
challenges, with expandable math/code for engineers. Do not require an API key
for the four core experiments.

Journey: choose a concept -> predict an outcome -> manipulate controls -> inspect
intermediate values -> compare runs -> complete a challenge -> follow a related
inference experiment or return to the originating paper. Each experiment includes
objectives, prerequisites, practical use, assumptions, assessment and references.
Retain cross-lab return context without exposing private research text in URLs.

Layout: concise explanation, primary visualization, labeled controls, expandable
mathematics/code/results/references. Include reset, presets, pause/step where
applicable, keyboard access, text equivalents, responsive layout and theme support.

## Launch backlog

| Priority / ID | Feature and interactions | Scientific acceptance |
|---|---|---|
| P0 / CL-TOK | Custom text; at least two named tokenizer configurations; colored boundaries, token IDs and counts; Unicode examples; optional dated cost inputs | Real versioned tokenizer artifacts match reference fixtures; explain byte/subword boundaries and special/chat tokens; no whitespace-based imitation |
| P0 / CL-EMB | Sentence selection, custom text through supported model path, cosine/Euclidean comparison, normalized-vector toggle, projection and original-space distances | Real model/version identified; zero norms handled; 2D distortion disclosed; comparisons use one compatible embedding space |
| P0 / CL-ATT | Editable bounded Q/K/V matrices; score, scale, mask, softmax and weighted-value steps; heatmaps and causal toggle | Validate dimensions; stable softmax; mask has zero probability; valid rows sum to one; define fully masked-row behavior; multi-head explanation distinguishes independent heads |
| P0 / CL-GEN | Editable synthetic logits; temperature, top-k, top-p, greedy/seeded sampling; before/after probabilities and repeated-sample histogram | Explicit synthetic label; temperature zero maps to greedy; deterministic tie rule; filter order documented; retained probabilities renormalize; seed reproduces draws |
| P1 | Transformer blocks, position encoding, chunking, vector search, retrieval and RAG pipeline | Separate specs and scientific fixtures before implementation |
| P2 | AI maps questions to registry templates | Structured validated parameters only; no generated frontend-code execution |

Embeddings have a no-key baseline: versioned precomputed real vectors for a
curated sentence set. Custom text uses a reviewed browser model if device/asset
budgets permit, otherwise an explicitly enabled gateway path. Never substitute
random vectors for a requested real embedding. If launch requires arbitrary
custom text without credentials, approve the local model/download budget first.

## Implementation and shared dependencies

- One registry entry and pure calculation module per experiment; UI consumes
  validated result schemas. Workers handle tokenization/projection when needed.
- Pin tokenizer/model artifact versions and licenses, with provenance and hashes.
  Download lazily, show progress and handle cancellation/failure.
- Reuse shared matrix/table, heatmap, chart, parameter, citation and assessment
  components. Build a component only when an experiment requires it.
- Save non-sensitive settings/results locally under a Studio namespace; provide
  versioned export/import and clear/reset. Account-based sync depends on S2.
- Cost estimates are optional arithmetic with units, provider/model and pricing
  date. They are not invoices and do not silently invoke a model.
- Link `attention` to InferenceLab KV memory, `generation` to scheduling, and
  `embeddings` to Paper2Lab retrieval concepts using shared concept IDs.

## Milestones

| ID | Increment | Dependencies | Review gate |
|---|---|---|---|
| C1 | Attention vertical slice | S1 | Real calculation, editable matrices, explanations, accessible heatmap and reference fixture |
| C2 | Tokenization and generation | C1 shared components | Two real tokenizers, Unicode boundaries, deterministic sampling, filter edge tests |
| C3 | Embeddings | Artifact/license decision; S2 only for provider mode | Offline curated data works; custom-text path and limitations explicit; projection validated |
| C4 | Complete learning journeys | C1-C3 | Challenges, compare/export, responsive themes, cross-lab navigation and scientific review complete |

## Verification and release acceptance

Unit/property tests cover empty and maximum text, Unicode, dimension errors,
overflow-resistant softmax, masked rows, cosine bounds, zero vectors, Euclidean
symmetry, projection fixtures, top-k limits, top-p edges and reproducible RNG.
Use independent reference outputs, not expected values generated by the same code.

Integration tests verify parameter validation, import/export versions, worker
cancellation and asset failures. Playwright changes controls and asserts numerical
outputs, keyboard usability, reset, saved-state restoration and cross-lab return.
No provider credentials/network are needed for deterministic checks.

Release only when all four launch experiments have reviewed references and
fixtures, usable keyboard/table alternatives, no false real-model claims, bounded
workloads and the shared performance/regression gates. Record reviewer and version.

## Risks, measurement and unresolved decisions

Large tokenizer/model assets can overwhelm school devices: set asset limits and
fallback to curated data explicitly. Projection can mislead: always expose
original-space distance. Synthetic generation can be mistaken for live inference:
label it at the visualization and export. Parameter edits must not freeze the UI.

Measure starts, challenge completions, voluntary before/after understanding and
cross-lab journeys, not just page hits. Do not collect entered text in analytics.
Select initial tokenizers, embedding model, supported devices, challenge rubric
and scientific reviewer before their milestones. Accuracy/engagement targets are
to be agreed after a reviewed pilot; do not invent learning-outcome claims.
