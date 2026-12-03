# Experiment registry

src/index.ts exports the validated scores-to-probabilities definition and lab
metadata. Only implemented experiments belong in `experiments`; planned topics
are not runnable entries. Consumers share IDs, routes, versions and provenance.

Runtime parameter/result schemas live in experiment-core; metadata publishes
JSON Schema representations. Cross-field refinements remain runtime checks.
Default parameters must pass their experiment schema in tests. Do not infer
scientific review from schema validity: reference-tested and independently
reviewed are different statuses.
