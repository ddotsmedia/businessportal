# ADR 0004: Docker Daemon Availability

## Status
Accepted

## Context
Docker is required for `docker compose up` (local integration environment and health check). The Postgres test database runs on host port 5433.

## Decision
- Scaffold checks run locally without Docker: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- Docker Compose is the integration environment; health check at `http://localhost:3100/api/health`
- DB tests (`packages/db/**/__tests__`) run under Vitest against the compose Postgres on port 5433 and are included in `pnpm test`

## Consequences
- DB tests require Docker Desktop running and `docker compose up -d db`
- Without Docker, DB tests fail fast rather than being skipped
