# Studio backend services

Status: boundaries only; no server, parser or worker implementation yet.

- `api/`: sessions, membership authorization and request/job contracts.
- `gateway/`: the single provider/credential/usage/budget boundary.
- `papers/`: extraction provenance, private retrieval, grounding and exports.
- `workers/`: restricted resource-limited durable job execution.

These modules can deploy independently from the frontend within this repository.
Preserve the existing Flask chatbot; do not replace its runtime or use its public
index for private research. ST-01 selected a separate FastAPI/Pydantic service;
see docs/studio/ARCHITECTURE_DECISIONS.md for the trade-offs. ST-03/ST-04 establish identity
and gateway controls before Paper2Lab processing.

Never commit credentials, uploaded documents or execution outputs. Never execute
arbitrary generated code on the application server. No production services or
infrastructure are created by this scaffold.
