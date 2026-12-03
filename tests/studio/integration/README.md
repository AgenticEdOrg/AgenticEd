# Integration tests

baseline.test.mjs checks the local preview's 35 protected routes, 83 assets,
private-file exclusion, mock metrics configuration and homepage integration tags.
Run `npm.cmd run test:baseline` from the repository root. Future Studio tasks add
API/database isolation, jobs and quotas; those are not covered yet. No production
credentials or live paid requests.
