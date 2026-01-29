# ArogyaOne Monorepo (Phase 0)

Backend-first skeleton enforcing OpenAPI-first delivery. Do not add business or UI features in this phase.

## Workspaces
- `apps/` — Next.js web + BFF shells and NestJS service stubs (health endpoints only).
- `packages/contracts` — OpenAPI specs (source of truth).
- `packages/clients` — Generated TypeScript clients (do not hand-edit).
- `packages/config` — Shared env loader only; no business logic.
- `infra/` — Docker/K8s/GitHub Actions stubs for local and CI flows.

## Commands
- `npm run lint` — workspace lint.
- `npm run typecheck` — strict TypeScript checks.
- `npm run contracts:lint` — Spectral validation of OpenAPI specs.
- `npm run contracts:generate` — Generates REST clients from aggregated spec.
- `npm run build` — builds all workspaces.

Phase 0 success: repo builds cleanly, CI blocks drift, services boot with `/health` only.
