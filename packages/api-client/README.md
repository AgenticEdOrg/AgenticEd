# Studio API client

Own versioned request/response contracts, schema validation, request IDs,
normalized errors and cancellation. This is browser-safe code: no service-role
keys, provider secrets, privileged credentials or server-only imports.

Identity, quotas and tenant checks remain server-enforced. Generate shared
contracts from the selected FastAPI/Pydantic Studio backend where appropriate
(ST-01 decision). No runtime client is implemented yet.
