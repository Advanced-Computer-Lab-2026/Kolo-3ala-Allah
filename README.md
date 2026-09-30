# Chronos

Chronos is the University Schedule Management System for CSEN 704 / DMET 706.
Requirements 1–5 provide GUC login, password reset by emailed OTP, logout,
own-account profiles and an in-app notification inbox. See
[authentication setup](docs/authentication.md) for configuration and Mailpit,
[profiles](docs/profiles.md) and [notifications](docs/notifications.md) for the
new models and notification adapter.

## Workspace

- `apps/web`: Vite, React and Tailwind CSS 4, organized by page area under `src/pages/`.
- `apps/api`: Express API, organized by domain under `src/domains/`, with
  authentication, database access and demo orchestration under `src/infrastructure/`.
- `scripts`: root entry points for initializing and removing demo data.
- `.agent/skills`: repeatable project workflows.
- `.agent/prototypes`: portable HTML/CSS UI examples with sample data.

See [architecture](docs/architecture.md) for module boundaries and the matching
API domain/client page structure.
Agent workflows and branch/commit approval rules are in [AGENTS.md](AGENTS.md).

Client screens use Tailwind utility classes with shared theme values in
`apps/web/src/style.css`. Repeated glass, button and heading utilities live in
`apps/web/src/shared/ui/styles.ts`; local font declarations stay beside their
assets. The Vite Tailwind plugin generates styles during development and builds.

## Course reference

Read [the extracted workbook](.agent/requirements/requirements.md) for functional
requirements, UI/UX grading, curriculum and evaluation data. The original XLSX
is alongside it. Original design exports are in
`.agent/stitch_chronos_university_schedule_system/`.

## Requirements

- Node.js 24 LTS
- pnpm 11
- Docker with Compose for the local MongoDB replica set, or an existing MongoDB replica set

## Start locally

Copy `apps/api/.env.example` to `apps/api/.env` if you have not configured it,
and set a random `BETTER_AUTH_SECRET` of at least 32 characters. Start Docker
Desktop, then run these commands from the repository root in PowerShell:

```powershell
pnpm install
docker compose up -d
$env:SEED_USER_PASSWORD = 'Choose-a-local-password!'
pnpm demo:init
Remove-Item Env:SEED_USER_PASSWORD
pnpm dev
```

The web app runs at `http://localhost:5173`; the API runs at
`http://localhost:4000`. `GET /api/health` is a technical health endpoint.
`pnpm dev` regenerates the OpenAPI document and frontend types before starting
both apps. Local OTP emails are captured by Mailpit at `http://localhost:8025`.

## Demo initialization

`pnpm demo:init` initializes all five demo account roles, two student academic
profiles, the demo advising student's advisor reference and a welcome notification
for each tagged account. Use the account emails in
[demo users](docs/authentication.md#demo-users) and the password you chose above.
Both student profiles start without a schedule: normal students see “Not Assigned”
and advising students see “Not Started.” Demo fixtures illustrate the implemented
profile and inbox screens; the complete workbook evaluation database is future work.

Run initialization again to add missing demo records; existing passwords,
academic data and notification read state are preserved. An existing untagged
account with the same email is skipped. To remove the seeded demo records, run
`pnpm demo:delete`. The older `users:create` and `users:delete` commands use the
same complete initializer. Demo commands refuse production execution.

## Application pages

| Route             | Current behavior                                                            |
| ----------------- | --------------------------------------------------------------------------- |
| `/login`          | Sign in with an active, provisioned GUC account; public signup is disabled. |
| `/reset-password` | Request an emailed OTP and reset the password.                              |
| `/`               | Compact own-profile card and recent notification preview.                   |
| `/profile`        | Full profile details for the signed-in user's role.                         |
| `/notifications`  | Own inbox with unread filtering, pagination and persistent read state.      |

Authenticated pages share an edge-to-edge header with the notification bell,
unread count and logout button. The bottom dock contains Home. The profile card's
expand icon opens `/profile`, and the inbox preview links to `/notifications`.
Protected routes redirect to login when there is no active session.

Student profiles show student ID, student type, major, faculty, current semester,
academic standing, schedule status and the assigned advisor when applicable.
Staff profiles show full name, GUC email and role. All profile and notification
access is restricted to the signed-in account on the backend.

## Models and notification integration

Better Auth owns account identities, credentials and sessions. `StudentProfile`
stores academic fields; `AccountIdentity` is a read-only identity view.
`ScheduleWorkflow` holds ordered actions per student and term, which determine
profile status. It is the foundation for future scheduling workflows; timetable
assignments and the full scheduling audit are still pending.

`Notification` stores recipient-owned messages, UTC event timestamps and read
state. The in-app adapter deduplicates delivery by recipient and event ID, while
conditional updates preserve the first read timestamp. Backend domains publish
through the exported notification service. Additional delivery channels can use
the adapter interface; email delivery workers and future event producers remain
pending. UI dates use `Africa/Cairo`. See the
[producer API](docs/notifications.md#producer-api) for transaction and adapter usage.

## Commands

Run commands from the repository root:

| Command             | Purpose                                                          |
| ------------------- | ---------------------------------------------------------------- |
| `pnpm dev`          | Generate API types and start the API and web app.                |
| `pnpm demo:init`    | Add missing tagged demo accounts, profiles and welcome messages. |
| `pnpm demo:delete`  | Remove tagged demo fixtures and their accounts.                  |
| `pnpm api:generate` | Generate OpenAPI and client types from backend schemas.          |
| `pnpm test:all`     | Run API and web tests.                                           |
| `pnpm check`        | Check formatting, lint, types, tests and builds.                 |
| `pnpm build`        | Generate API types and build both applications.                  |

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
Profile and notification tests cover own-account access, workflow status and
adapter behavior. To also run MongoDB persistence and full demo lifecycle checks,
set `MONGODB_TEST_URI` to a local replica set:

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm check
Remove-Item Env:MONGODB_TEST_URI
```

MongoDB tests create randomly named test databases, verify their names before
cleanup, and leave application data untouched. They cover notification
deduplication, concurrent reads, pagination, transaction rollback and complete
demo initialization/cleanup. These integration suites are skipped when the test
URI is absent. See [verification details](docs/notifications.md#demo-data-and-verification).

`pnpm api:generate` rebuilds the API document and
frontend types from backend declarations; generated files must not be edited.
TypeScript 7 supplies the `tsc` compiler; a TypeScript 6 compatibility package
supplies the compiler API needed by the current OpenAPI type generator.

## Current scope

Login, password recovery, authentication middleware, protected page redirects,
own-account profiles, the home dashboard, in-app notifications, the notification
adapter core and complete demo initialization are implemented. Schedule management,
academic rules, payments, email notification delivery and full evaluation data
remain future feature work.
