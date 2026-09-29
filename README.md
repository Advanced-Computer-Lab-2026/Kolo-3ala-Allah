# Chronos

Chronos is the University Schedule Management System for CSEN 704 / DMET 706.
Requirements 1 and 2 provide GUC account login and password reset by emailed OTP.
See [authentication setup](docs/authentication.md) for configuration, Mailpit,
and the root scripts to create and delete demo users for all five categories.

## Workspace

- `apps/web`: Vite and React, organized by page area under `src/pages/`.
- `apps/api`: Express API, organized by domain under `src/domains/`.
- `.agent/skills`: repeatable project workflows.
- `.agent/prototypes`: portable HTML/CSS UI examples with sample data.

See [architecture](docs/architecture.md) for module boundaries and the matching
API domain/client page structure.

## Course reference

Read [the extracted workbook](.agent/requirements/requirements.md) for functional
requirements, UI/UX grading, curriculum and evaluation data. The original XLSX
is alongside it. Original design exports are in
`.agent/stitch_chronos_university_schedule_system/`.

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
API. Set a random `BETTER_AUTH_SECRET` before starting. Local OTP emails are
captured by Mailpit at `http://localhost:8025`.

## UI reference

Open `.agent/prototypes/index.html` directly in any browser, or host the `.agent/prototypes/`
folder on any static web server. The glass dock connects the timetable, advising
roster, swap requests, history and catalogue with relative links. See the
[prototype guide](.agent/prototypes/README.md) for screenshots and design tokens.
The reference uses plain HTML/CSS and local assets, with no build or backend.

## Checks

```sh
pnpm check
```

This runs formatting, linting, type checking, tests, and builds. Authentication
tests cover account permissions, OTP recovery, and demo account cleanup.
`pnpm api:generate` rebuilds the API document and
frontend types from backend declarations; generated files must not be edited.
TypeScript 7 supplies the `tsc` compiler; a TypeScript 6 compatibility package
supplies the compiler API needed by the current OpenAPI type generator.

## Current scope

Login, password recovery, authentication middleware, protected page redirects,
and demo user scripts are implemented. Schedule management, academic rules,
payments, notifications, and full evaluation data remain future feature work.
