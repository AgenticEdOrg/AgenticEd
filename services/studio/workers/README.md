# Restricted background workers

Own durable bounded processing stages, heartbeat/retries, cancellation and
idempotent cleanup. Run parsers with restricted network, temporary storage and
CPU/memory/time limits. No provider or host credentials in parser processes.
Coordinate paid requests through the shared gateway. A directory alone provides
no isolation: validate the deployment boundary before processing untrusted files.
Generated-code execution is outside the launch scope.
