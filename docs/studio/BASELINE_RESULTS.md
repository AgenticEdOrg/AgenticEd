# ST-01 baseline results

Completed: 2026-12-03. Local Windows, Node 24.21.0, npm 11.19.0,
Playwright 1.63.0, installed Google Chrome. Tests are offline with local API
fixtures; no production totals were read or modified and no paid calls made.

| Check | Result |
|---|---|
| `npm.cmd run test:baseline` | 5 passed; 0 failed |
| Direct legacy routes | 35/35 served; nested routes and paths with spaces included |
| Inventoried static assets | 83/83 served |
| `npm.cmd run test:e2e` | 16 passed; 0 failed/skipped/flaky; clean exit in 22.6 seconds |
| Desktop / mobile | 8 scenarios each at 1440x1000 / 390x844 |
| Static file-link inspection | No missing local file targets in 35 HTML pages |
| `git diff --check` | Passed |

Browser scenarios: metrics values, search layering and keyboard selection,
responsive navigation, lesson autosave/visited state, quiz grading persistence,
certification course/exam links, portfolio persistence/dashboard, chatbot
open/answer/close and unavailable metrics handling. These are behavior checks,
not a comprehensive WCAG or scientific audit.

## Environment failures and recovery

- `npm` resolved to a PowerShell script blocked by local execution policy;
  `npm.cmd` works without changing system policy.
- Offline installation could not use the listed cache. Restricted network
  installation failed with EACCES. Authorized elevated install with install
  scripts disabled succeeded, writing a pinned lockfile and workspace cache.
- First sandboxed E2E run reported 14 passing scenarios but hung during process
  cleanup and was interrupted. That run was not treated as a completed suite.
  Added the portfolio case and reran under normal process permissions: all 16
  tests passed and the runner exited with code 0.
- Git emitted warnings about an inaccessible user-global ignore file; repository
  status and project-local ignores worked. No global configuration was changed.

## Limits and follow-up

Remote Pages settings, deployed chatbot health, production Supabase grants,
provider responses, external font rendering, other browser engines and load
capacity remain unverified. These are future release/integration gates. Existing
findings BASE-01 through BASE-07 are tracked in ROUTE_INVENTORY.md and were not
silently fixed as part of the baseline. No legacy site runtime file was modified.

ST-01 is complete for local architecture/baseline scope. Next eligible task:
ST-02, shared Studio frontend foundation. It has not been started.
