# ArogyaOne Phase 0

This repository is the Phase 0 backend-first skeleton. Rules:
- OpenAPI contracts in `packages/contracts` are the only source of truth; generate clients via `npm run contracts:generate`.
- No business logic is present; services only expose `/health`.
- BFF and web are placeholders; all real data must flow from backend services once implemented.
- CI blocks lint/typecheck/contract drift; extend `phase0-ci.yml` instead of bypassing it.
