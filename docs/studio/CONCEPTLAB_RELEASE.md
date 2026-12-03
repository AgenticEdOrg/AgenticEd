# ConceptLab release record (CL-06)

Status: **verification pending.** All automated gates below pass on the recorded
run. The independent scientific review required by
[CONCEPTLAB_PLAN.md](CONCEPTLAB_PLAN.md#verification-and-release-acceptance) has
not been done, and no reviewer has been named, so ConceptLab is **not** released.
Nothing has been published to the root `studio/` folder or deployed.

## Versions under review

| Experiment | Registry ID / version | Route | Evidence | Branch introduced |
|---|---|---|---|---|
| Scores to probabilities (foundation) | scores-to-probabilities 1.0.0 | /studio/conceptlab/softmax/ | Illustrative | ST-02 |
| Text to tokens | tokenizer-comparison 1.0.0 | /studio/conceptlab/tokenizers/ | Illustrative inputs, real tokenizers | feature/cl-02-tokenizers |
| Meaning as vectors | embedding-similarity 1.0.0 | /studio/conceptlab/embeddings/ | Measured (precomputed real vectors) | feature/cl-04-embeddings |
| Attention, step by step | attention-qkv 1.0.0 | /studio/conceptlab/attention/ | Illustrative | feature/cl-01-attention |
| Choosing the next token | decoding-sampling 1.0.0 | /studio/conceptlab/sampling/ | Illustrative (synthetic logits) | feature/cl-03-sampling |

Artifacts: js-tiktoken 1.0.21 (gpt2, o200k_base ranks; MIT), vocabulary files
SHA-256 pinned at build; all-MiniLM-L6-v2 vectors at revision
751bff37182d3f1213fa05d7196b954e230abad9 (Apache-2.0), dataset file SHA-256
pinned at build. Branches are stacked: each CL branch contains the previous one;
feature/cl-06-validation contains all of ConceptLab.

## Release gates and evidence

| Gate (from the plan) | Evidence | Result |
|---|---|---|
| Reviewed references for all four launch experiments | References listed in each registry entry and on each page | References present; **scientific review not done** |
| Independent fixtures | Hand-worked attention values; Python-computed softmax/RNG values; OpenAI Python tiktoken token IDs; NumPy cosine/PCA values (see EXPERIMENT_REGISTRY.md) | Pass |
| Keyboard and table alternatives | Heatmap/plain table, token table view, sampling table, embedding table view; keyboard stage navigation, reset and cross-lab links tested | Pass |
| No false real-model claims | Synthetic logits labelled on page and chart; attention/softmax marked illustrative; embeddings show model, revision and hashes; custom embedding text disabled rather than faked | Pass (by inspection and tests) |
| Bounded workloads | workload.test.mts: largest inputs - attention < 5 ms, 1,000 samples < 20 ms, PCA < 250 ms, 2,000-character tokenization < 500 ms (median) | Pass |
| Accessibility sweep | Every Studio route at 320, 768, 1024 px plus desktop 1440 and mobile 390 projects: one h1, `lang`, unique IDs, image alt text, no unnamed controls, no horizontal overflow | Pass (automated only) |
| Performance budget | All shipped JavaScript <= 250 KB gzip (route check); data files load only on their page | Pass |
| Legacy regression | Academy baseline integration and browser suites; Academy storage keys unchanged by Studio saves | Pass |
| Provider-free journey | No credentials or network calls; route check fails on any fetch other than same-origin hashed data files | Pass |

The command results for the final run are in IMPLEMENTATION_TRACKER.md (CL-06).

## Known limitations

- Scientific review pending for every experiment; treat content as reviewed by
  tests only.
- Embeddings: custom text is not supported. Enabling it needs a maintainer
  decision on an in-browser model (~25 MB) or a gateway path (ST-04).
- Tokenizers: two OpenAI encodings only; counts cover text, not chat formatting;
  cost is arithmetic on a user-entered price.
- Sampling: synthetic one-step logits, not a running model.
- Attention: one head, no learned projections, at most 4 tokens and 4 columns.
- Saved work is local to one browser (ST-03 cloud sync not implemented).
- Accessibility checks are automated; no manual screen-reader or cross-browser
  (Firefox/Safari) review has been done. Tests run in Chrome only.
- InferenceLab and Paper2Lab have no experiments yet; cross-lab links go to
  their landing pages, which say so.

## Reviewer and version record

| Item | Value |
|---|---|
| Scientific reviewer | **Not assigned** |
| Review date | — |
| Versions reviewed | — |
| Outcome | — |

Fill this table when a reviewer signs off; then update the tracker status from
"implemented; verification pending" to "complete" only if every gate passes.

## Maintaining the content

- **Add an experiment:** add a pure engine with strict input/result schemas in
  `packages/experiment-core/src`, a registry entry and runtime contract in
  `packages/experiment-registry/src/index.ts`, a page component and HTML entry,
  then list the route in `apps/studio/vite.config.ts`,
  `scripts/studio/prepare-publish.mjs`, the route integration test and the
  browser route list. Add it to the learning path in `ConceptLabHome.tsx`.
- **Changing an experiment's inputs:** bump its major version. Saved scenarios
  and imports from the old major version are then treated as stale.
- **Tokenizers:** upgrading js-tiktoken changes vocabulary hashes automatically;
  rerun `scripts/studio/reference-data/tokenizer_reference.py` and the unit tests.
- **Embeddings:** regenerate with `scripts/studio/reference-data/` (see its
  README), then update the NumPy reference values in `embeddings.test.mts`.
- **Publishing:** run `npm.cmd run prepare:studio` only when a release is
  approved; it copies the build (including the JSON data files) into `studio/`.
