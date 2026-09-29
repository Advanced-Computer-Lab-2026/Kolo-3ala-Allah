# Chronos

Chronos is the University Schedule Management System for CSEN 704 / DMET 706.
This repository currently contains project infrastructure only. Functional requirements
from the course workbook have not been implemented.

## Workspace

- `apps/web`: Vite and React, organized by page area under `src/pages/`.
- `apps/api`: Express API, organized by domain under `src/domains/`.
- `.agent/skills`: repeatable project workflows.

See [architecture](docs/architecture.md) for module boundaries and the matching
API domain/client page structure.

## Requirements

- Node.js 24 LTS (Node.js 22.12 or later can run the initial scaffold)
- pnpm 11
- Docker with Compose for the local MongoDB replica set, or an existing MongoDB replica set

## Start locally

```sh
pnpm install
docker compose up -d
pnpm dev
```

The web app runs at `http://localhost:5173`; the API runs at
`http://localhost:4000`. `GET /api/health` is a technical health endpoint.
`pnpm dev` regenerates the OpenAPI document and frontend types before starting
both apps. Copy `apps/api/.env.example` to `apps/api/.env` when configuring the
API later.

## Checks

```sh
pnpm check
```

This runs formatting, linting, type checking, tests, and builds. No course
feature tests exist yet. `pnpm api:generate` rebuilds the API document and
frontend types from backend declarations; generated files must not be edited.
TypeScript 7 supplies the `tsc` compiler; a TypeScript 6 compatibility package
supplies the compiler API needed by the current OpenAPI type generator.

## Current scope

The app intentionally has no login, schedule management, academic rules,
payments, notifications, or database records yet. The course requirements and
evaluation data will be implemented on separate feature branches.
