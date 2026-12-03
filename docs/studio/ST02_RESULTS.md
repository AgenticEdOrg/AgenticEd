# ST-02 completion evidence

Completed 2026-12-03. Scope: runnable shared frontend foundation, not completion
of the three labs. No deployment or production data changes.

## Implemented behavior

- Five static entry routes: /studio/, /studio/conceptlab/,
  /studio/inferencelab/, /studio/paper2lab/, /studio/conceptlab/softmax/.
- Academy branding with scoped styles, responsive layout, light/dark preference,
  keyboard skip/navigation, reduced motion and available-experiment search.
- One validated registry entry with version, schemas, units, references,
  assumptions, objectives and separate execution/evidence classifications.
- Shared input controls, matrix/data table, evidence badge and reference panel.
- A real deterministic softmax calculation, editable inputs, invalid-input
  feedback, probabilities, all intermediate values, presets/reset and a prediction
  question. No provider/credentials/backend requests; no random or canned results.
- Truthful planned status for unimplemented lab features; Paper2Lab uploads are
  not enabled. No changes to existing Academy pages, progress keys or chatbot.

## Checks

| Command/check | Result |
|---|---|
| npm.cmd run typecheck:studio | Strict TypeScript check passed |
| npm.cmd run test:studio | 8 math/schema tests passed |
| npm.cmd run build:studio | Five static HTML entries and scoped assets generated |
| npm.cmd run test:studio-routes | 3 checks passed; assets/404s/bundle budget |
| npm.cmd run test:baseline | 5 checks passed; 35 legacy routes, 83 public assets |
| npm.cmd run test:e2e | 30 desktop/mobile tests passed, clean exit in 23.0s |
| Final targeted Studio browser run | 14 passed after strengthening result-schema normalization checks |
| Visual review | Overview, dark experiment and mobile experiment reviewed |
| git diff --check | Passed |

The final build ships approximately 101.73 KB gzip of JavaScript and 3.87 KB gzip
of CSS, plus the existing bundled brand image. Below the proposed 250 KB JS
budget. No tokenizer/model downloads or network-based assets are required.
Browser tests block external requests and assert no fetch/XHR calls from Studio.

## Setup and review

From E:/Agenticedacademy/AgenticEd:

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run check:studio
npm.cmd run preview:studio
```

Open http://127.0.0.1:4173/studio/. The composed local preview serves built Studio
alongside the preserved Academy, whose external services are mocked. Restart the
preview after rebuilding; stop it before E2E. Build output is ignored by Git and
is not copied over the existing site. Production publication needs a separate
reviewed artifact/deployment step.

## Dependencies and recovered failures

Pinned React/react-dom 19.3.1, Vite 8.4.1, TypeScript 7.0.2, Zod 4.6.7 and type
packages; Playwright remains 1.63.0. Dependency versions were checked before
installation. npm ls validates the workspace links; the root lockfile is updated.
No API frameworks or chart suites installed. Root JavaScript module semantics
remain unchanged; unit tests use .mts to avoid a module-type warning.

An initial filtered workspace installation did not add Zod, and the subsequent
dependency install stalled. Corrected explicit manifests and a bounded-timeout
install completed successfully. No failed product tests remain.

## Remaining scope and limits

Independent scientific review is still pending and visibly distinguished from
reference-fixture verification. The example is not a trained-model output, full
attention experiment or inference benchmark. This does not complete CL-01/IL-01.
Scores reset on refresh; only theme is stored under agenticed:studio:theme:v1.
Private identity, cloud saves, AI gateway, uploads and execution are not implemented.

Chrome desktop/mobile and manual visual review are not an exhaustive WCAG audit
or cross-browser qualification. Production hosting, backend policies and providers
remain outside this task. Next: CL-01, IL-01 after its preset decisions, or ST-03
after its identity/retention decisions. No later task was started.
