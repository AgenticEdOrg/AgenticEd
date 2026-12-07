# Local Academy regression baseline (ST-01)

Run from the AgenticEd repository. Node.js 24 was used for verification; the
Studio TypeScript test runner requires Node 24 in this setup. Python is not needed for these checks.

## Setup and commands

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run check:studio
npm.cmd run test:baseline
npm.cmd run test:e2e
npm.cmd run preview:baseline
```

On shells without PowerShell's npm.ps1 restriction, `npm` works instead of
`npm.cmd`. The browser tests use installed Google Chrome by default. To use an
installed Microsoft Edge:

```powershell
$env:STUDIO_BROWSER_CHANNEL = 'msedge'
npm.cmd run test:e2e
```

No browser download is performed by install scripts. Install a supported browser
if neither is present. Tests own port 4173 and intentionally refuse to reuse an
unknown server. Close the manual preview before E2E; the runner starts/stops it.
Manual preview is http://127.0.0.1:4173 and can be stopped with Ctrl+C.

## Scope and isolation

The preview serves the **existing Academy and built Studio foundation**, not a
completed three-product Studio. Its
allowlist comes from fixtures/legacy-inventory.json. It binds only to localhost,
does not list directories, and rejects backend sources, dotfiles, SQL and unknown
files. Configuration responses point to local fixtures; production credentials
are neither read nor needed. CSP prevents remote API/font/image connections.
E2E adds request interception as defense in depth and blocks service workers.

Manual preview metrics and chatbot answers are **mock data**, not real site
totals or research outputs. These fixtures are never seeded into production.
Expect offline fonts and no live Hits.sh/country/provider behavior. The mock
certificate verification returns no record; issuance is not performed.

## Studio foundation commands and artifact

`npm.cmd run check:studio` performs strict TypeScript checks, 66 mathematical/
schema/workload tests (8 softmax, 11 attention, 11 tokenizer, 13 sampling, 10 embeddings, 9 progress,
4 bounded-workload timings), the isolated Vite build and three built-route/bundle checks.
`npm.cmd run test:e2e` rebuilds Studio before the browser suite so it never
silently tests stale assets. It runs one test at a time; each test has a 30 s
limit and the whole run a 10-minute limit (PROPOSED IL-D12). `npm.cmd run preview:studio` serves the composed
artifact at http://127.0.0.1:4173/studio/. Build first and restart preview after
rebuilding because its public asset allowlist is captured at startup.

Nine real HTML entry files are generated only under apps/studio/dist. Unknown
Studio routes return 404; source files and backend modules are not served.
The artifact has no credentials, upload data or API dependency. Deployment is
not configured by these scripts. `dev:studio` is a Studio-only development
server; use composed preview for Academy links and regression checks.

## Coverage

- Node integration checks: 35 direct HTML routes, 83 static assets, private-path
  exclusion, safe preview config/metrics responses, both chatbot and metrics tags.
- Playwright: desktop 1440x1000 and mobile 390x844; metrics loading/failure,
  search result layering over the metric strip and keyboard selection, mobile
  menu, lesson autosave/progress, quiz result persistence, course/exam links,
  portfolio storage/dashboard navigation and mocked chatbot interaction.
- Studio Playwright: direct refresh of all five routes, API-independent rendering,
  catalog search, numeric controls/presets/reset, invalid/empty input recovery,
  theme persistence, keyboard skip navigation, reduced motion, blocked storage,
  explicit planned-lab states, Academy navigation and mobile page overflow.
- Attention (CL-01) Playwright: matrix edits drive every stage and the challenge,
  causal/fully masked presets, invalid input recovery, resizing, keyboard stage
  navigation, plain-table toggle and reset, on desktop and mobile.
- Tokenizers (CL-02) Playwright: real vocabularies load, Japanese/emoji/number
  counts, partial-byte tokens, table view, challenge, 2,000-character limit, cost
  arithmetic, reset, download failure, integrity failure, cancel and retry.
  Vocabulary JSON files are part of the build and served by the local preview.
- Sampling (CL-03) Playwright: presets change probabilities, greedy/top-k/top-p
  statuses, seeded sequences repeat, saved-run comparison, challenge, validation,
  token-count changes and keyboard reset.
- Embeddings (CL-04) Playwright: real-vector cosine/distance, normalization,
  neighbours, distortion disclosure, challenge, table view, provenance, reset,
  dataset download and integrity failures with retry. The route check treats only
  same-origin, build-hashed /studio/{tokenizers,embeddings}/*.json files as assets;
  any other fetch/XHR still fails it.
- Journeys (CL-05) Playwright: save/refresh/restore/compare/delete scenarios with
  Academy keys unchanged, learning-path filters and progress, export, invalid and
  stale-version imports, clear with confirmation and re-import, keyboard cross-lab
  navigation with safe return context, and blocked storage.
- CL-06 sweep: all nine Studio routes at 320, 768 and 1024 px inside both the
  desktop and mobile projects: no horizontal overflow, one h1, lang="en", unique
  IDs, image alt text, and no button/link/textbox/combobox/checkbox/spinbutton/
  slider/searchbox without an accessible name (Playwright aria snapshot). This is
  automated only; manual screen-reader review is still required.
- Studio unit tests use Node native TypeScript stripping on .mts files. Runtime
  schemas are strict; invalid inputs and inconsistent results are rejected.
- Compressed shipped JavaScript is checked against the 250 KB foundation budget.
- Route/link inventory is documented in ROUTE_INVENTORY.md. Test changes to
  legitimate existing routes deliberately; do not silently regenerate a baseline
  to bless removed routes.

Run these before and after later Studio increments. Add scientific, API/tenant,
worker and cross-lab tests as actual features arrive. Do not run the inherited
chatbot pytest suite automatically: some cases initialize model downloads and
others call a real provider if credentials are present.

## Evidence and limits

Playwright writes test-results/baseline.json and failure artifacts under
test-results/ (ignored). Reports must distinguish assertions passing from a
runner that exits cleanly. Normal Windows process permissions may be required
for browser/server cleanup in restricted agent sandboxes. Do not weaken tests
or disable network stubs to accommodate sandbox failures.

This baseline is not exhaustive accessibility, cross-browser coverage, API
security validation or production load testing. Fonts are local fallbacks;
provider behavior, database policies and hosting remain unverified remotely.
No CI/deployment workflow is added in ST-01; publication remains unchanged.
