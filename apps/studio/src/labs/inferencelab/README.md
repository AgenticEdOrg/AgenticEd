# InferenceLab module

Experiment pages for [InferenceLab tasks](../../../../../docs/studio/INFERENCELAB_PLAN.md).
Math and schemas live in packages/experiment-core; registry entries and model
presets in packages/experiment-registry; reusable controls and charts in
packages/visualization. This folder only holds pages.

- ExperimentFrame.tsx: shared page layout, text-field state, validation message.
- MemoryExperiment.tsx: IL-01 GPU memory estimator.
- PagingExperiment.tsx: IL-02 KV cache growth and paged allocation.
- QuantizationExperiment.tsx: IL-03 number formats and integer quantization.
- PrefillDecodeExperiment.tsx: IL-04 prefill/decode work and roofline.
- BatchingExperiment.tsx + batching.worker.ts: IL-05 batching simulation in a Web Worker (Run/Cancel).

ExperimentFrame also gives every page a "Why this matters" line, glossary terms
(`G` wraps the shared `Term`/`TermArea` from packages/visualization, with
definitions in packages/experiment-registry/src/glossary.ts), challenge hints that
appear after a wrong answer, a "What you just learned" card after the right one,
and a collapsed "For reviewers" section. Each challenge's correct answer is checked
against the real calculation in tests/studio/unit/challenges.test.mts.

ExperimentFrame also shows the shared scenario panel (export, save in this
browser, import) and "Where to go next" links for every page.

Pages are lazy-loaded by the shell. No network, API key or GPU is used.
Proposed decisions are in docs/studio/INFERENCELAB_ASSESSMENT.md.
