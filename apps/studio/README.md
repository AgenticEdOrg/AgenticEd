# AI Studio frontend

ST-02 is implemented: a React/TypeScript/Vite multi-page frontend with a shared
shell and a deterministic scores-to-probabilities experiment. The full ConceptLab,
InferenceLab and Paper2Lab feature tasks remain separate future increments.

## Run locally

From the AgenticEd repository root (Node 24 used for verification):

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run check:studio
npm.cmd run preview:studio
```

Open http://127.0.0.1:4173/studio/. This composed preview also serves existing
Academy pages with mock external services. Stop it before running E2E tests.

`npm.cmd run dev:studio` starts a Studio-only Vite development server. Use the URL
with `/studio/` printed by Vite. Academy links are validated in the composed preview,
not the standalone Vite server. Rebuild and restart composed preview after edits.

## Public artifact

`npm.cmd run build:studio` writes only apps/studio/dist. Map its CONTENTS to
`/studio/` in a reviewed publication artifact. No root site copy, CNAME rewrite,
production publish workflow or SPA 404 fallback is configured.

Static entries: Studio overview, ConceptLab, InferenceLab, Paper2Lab, and
ConceptLab softmax. Unknown routes return 404 in the composed preview. Lab
readiness is explicit; no AI upload form or invented research result is present.

## Ownership

- src/shell: scoped styles, themes, accessible navigation and catalog/lab views.
- src/labs/conceptlab: the functional softmax foundation example (not CL-01).
- packages/experiment-core: pure mathematics and runtime contracts.
- packages/experiment-registry: validated definitions and lab metadata.
- packages/visualization: shared controls, table, evidence and reference panels.

Only theme preference is persisted, at `agenticed:studio:theme:v1`. No user data
or credentials are sent to a service. Existing Academy local storage is untouched.
The UI works when storage is blocked; values reset when an experiment is reloaded.

See [tasks](../../docs/studio/IMPLEMENTATION_PLAN.md),
[contracts](../../docs/studio/EXPERIMENT_REGISTRY.md) and
[checks](../../docs/studio/TESTING.md).
