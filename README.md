# Chronos — University Schedule Management System

Chronos is a MERN application for the German University in Cairo's CSEN 704 / DMET 706 course project. It brings Normal Students, Advising Students, Advisors, Coordinators and Administrators into one system for academic records, timetable visibility and scheduling administration.

This guide follows the course's [Great Learning README template](https://www.mygreatlearning.com/blog/readme-file/) and documents verified Sprint 1 features and selected Sprint 2 workflows. The [course workbook](.agent/requirements/requirements.md) defines behavior; screenshots and fictional demo data illustrate it.

## Motivation

University scheduling requires students and staff to coordinate course prerequisites, published offerings, available seats, deadlines and academic standing. Chronos gives each role a focused view of that work, keeps permissions and academic checks on the backend, and makes the student's current schedule and workflow state visible. The project also provides practical experience building, testing and maintaining a complete MERN application against a shared course specification.

## Build Status

**REQ-71 local implementation verification: 6 November 2026, Linux.** Advisor and Coordinator can list eligible published courses and add an eligible non-mandatory course to an open advising draft. The implementation excludes completed, prerequisite-ineligible, mandatory, season-ineligible and already-listed courses, and increments the draft revision while reserving one teaching group atomically. Focused HTTP boundary and web component coverage have been added; live browser, integration, and full-project verification are pending until the final check.

**Latest complete local verification: 28 October 2026.** `pnpm check` passed formatting, lint, generated contracts, all TypeScript checks, **1,152 tests** (899 API in 68 files and 253 web in 35 files, no skips), and both production builds on Windows, Node 24.13.0, pnpm 11.21.0 with an isolated MongoDB 8.3 replica set. A subsequent authentication/login check passed formatting, lint, types, 246 web tests, 821 API unit tests and both builds (78 database integration tests skipped without `MONGODB_TEST_URI`). Remote CI, real screen-reader/device/forced-color and OS reduced-motion verification remain pending.

**REQ-72 local implementation verification: 5 November 2026, Windows.** Advisor and Coordinator can remove one non-mandatory course from an advising student's draft schedule. Focused API route tests passed 8 cases without MongoDB. The MongoDB integration file passed 4 cases on `mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true`, including mandatory-course rejection, draft-only protection, seat release, and isolation from the other student, catalogue, offering, template, and removal requests. Focused web tests passed 5 cases. API and web typechecks passed. A full `pnpm check`, live browser pass, and refreshed timetable screenshot were not run. Root `corepack pnpm api:generate` fails in this environment because the script calls bare `pnpm`; the OpenAPI document and client types were generated with Corepack filter and `openapi-typescript` directly.

**REQ-83 local implementation verification: 6 November 2026, Windows.** An Advisor can request extra credit hours for an advising student from the advising-student details. The request is stored as pending. It does not approve the hours, change the schedule, or charge the wallet. Focused API service and route tests and the student-details form tests passed. API and web typechecks and production builds passed. On 6 November 2026 the REQ-83 MongoDB integration file passed 2 tests on `mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true`. Live browser review and a refreshed advising screenshot were not run. Coordinator approval and student settlement of a newly created request remain separate requirements.

**REQ-85 local implementation verification: 6 November 2026, Windows.** A Coordinator can search extra-hours requests by GUC student ID (`XX-XXXX`) from `/extra-hours`. Focused API service and route tests passed with the REQ-83 service and route files (38 tests). The search page, extra-credit form, and workspace navigation tests passed (27 tests). REQ-52 advising filters passed 33 tests. The REQ-85 MongoDB integration test passed 1 test on `mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true`, together with the REQ-83 integration file. API and web typechecks passed. A full `pnpm check` was not run. Live browser review and a refreshed screenshot were not run. Approval, rejection, and request filtering remain separate requirements.

**REQ-62 local implementation verification: 6 November 2026, Linux.** Advisor and Coordinator can create an open draft schedule for an advising student in their current term while viewing submitted preferences (which are optional and do not block schedule creation). Focused API route tests passed 9 cases, domain unit tests passed 4 cases, MongoDB integration tests cover student, term and atomic workflow creation, and web component tests passed 6 cases. Full API and web typechecks and contract generation passed.

**UI redesign: 28 October 2026.** Implemented on `feat/ui-improvements` (see [UI design decisions](docs/ui-improvements.md)): warm-paper academic workbench surfaces, full-height desktop sidebar with smooth 250 ms collapse, mobile navigation drawer with direct Sign out, minimal unboxed authentication forms, shared accessible dialogs with `scrollbar-gutter: stable`, width-aware filter grids, readable schedules, mobile record layouts and form recovery. Deferred Sprint 2 workflows retain their existing scope.

**Historical complete local verification: 11 October 2026, on Node.js 24.21.0.** `pnpm check` passed formatting, lint, generated API contracts, API/web/root-script type checking, **1,085 tests** (883 API in 65 files and 202 web in 26 files, with no skipped tests), and both production builds. MongoDB integration tests ran against a disposable local MongoDB 8 replica set. This run includes the Req-26 published-slot deletion regression. The earlier [demo verification record](docs/test-scenarios.md#verified-run-2026-10-11) documents its own baseline. This evidence describes the local working tree; it does not certify a deployed release.

**REQ-38 local implementation verification: 15 October 2026.** The isolated `req38-my-swap-requests.test.ts` run passed 2 tests; `pnpm typecheck`, `pnpm lint`, the API/web production builds, and formatting checks for the changed files passed. A new full `pnpm check` stopped at repository-wide formatting because 43 unrelated existing files need formatting, so the complete test suite was not rerun for this change. No remote CI result is available, and the UI/database flow has not been manually exercised.

**REQ-39 local implementation verification: 15 October 2026.** The isolated `req39-withdraw-swap-request.test.ts` run passed 9 tests; `pnpm typecheck`, `pnpm lint`, the API/web production builds, and formatting checks for the changed files passed. `pnpm check` stopped at repository-wide formatting because 43 unrelated files need formatting, so the complete test suite was not run. No remote CI result is available, and the withdrawal flow has not been manually exercised against a local database or browser.

**REQ-36 local implementation verification: 15 October 2026.** The isolated `req36-eligible-swap-requests.test.ts` run passed 5 tests; `pnpm typecheck`, `pnpm lint`, `pnpm build`, API contract generation and formatting checks for all changed files passed. `pnpm check` stopped at repository-wide formatting because 43 unchanged files need formatting, so the complete test suite was not run. No remote CI result is available; same-term eligibility and the new Requests page section still need manual verification using isolated local data, followed by a refreshed `/requests` screenshot.

**REQ-37 local verification: 1 November 2026.** Before the stale-request cleanup fix, `pnpm test:all` reported 825 API tests passed and 78 API integration tests skipped without `MONGODB_TEST_URI`, plus all 253 web tests passed. For the cleanup fix, the isolated `req37-stale-open-request-cleanup.test.ts` passed 3 tests; `pnpm lint`, `pnpm typecheck` (including API contract generation), `pnpm build` and formatting checks for the changed files passed. The full test suite was not rerun after this follow-up. `pnpm check` stopped at its first formatting step because 37 unchanged repository files need formatting. No remote CI result is available. Manual database transaction/browser verification and the refreshed `/requests` screenshot remain pending.

**REQ-40 local implementation verification: 1 November 2026, Windows, Node.js 24.11.0.** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm test:all` and `pnpm build` passed. The complete test run included 837 passing API tests, 78 skipped API integration tests, and 256 passing web tests; the isolated REQ-40 coverage includes 9 API and 3 web cases. `pnpm check` stopped at repository-wide `format:check`, which reported 39 files needing formatting; the changed REQ-40 source files pass targeted formatting checks. The demo initializer now refreshes the tagged Winter 2026 advising deadline to 31 January 2027 at 23:59:59 Cairo, but MongoDB was unavailable locally, so that deadline refresh has not been applied to a running database; run `pnpm demo:init` after starting MongoDB. Database-backed manual and browser checks remain pending. No remote CI result is available.

**REQ-42 local implementation verification: 1 November 2026, Windows, Node.js 24.11.0.** The API suite passed 852 tests with 78 database integration tests skipped without `MONGODB_TEST_URI`; the web suite passed 261 tests. API/web/script type checks, lint, API contract generation and both production builds passed. The isolated REQ-42 service/route tests passed 10 cases and its UI tests passed 2 cases. Changed TypeScript files pass formatting checks; repository-wide `oxfmt --check .` still flags `README.md` and `docs/test-scenarios.md`. Docker/MongoDB was unavailable for live database/browser review and the refreshed `/schedule` screenshot. No remote CI result is available.

**REQ-43 local implementation verification: 1 November 2026, Windows, Node.js 24.11.0.** `pnpm check` stopped at repository-wide formatting and reported `README.md` and `docs/test-scenarios.md`. The 14 changed TypeScript files pass targeted Oxfmt; direct Oxlint, API/web/root-script TypeScript checks, API contract generation, API production build and web production build passed. The API suite passed 861 tests and skipped 78 MongoDB integration tests without `MONGODB_TEST_URI`; the web suite passed 263 tests. Isolated REQ-43 coverage contributed 9 API and 2 web tests to those totals. The Advisor query is filtered by assigned advising-student profile ObjectIds; Coordinator reads are system-wide. Live database/browser review of `/slot-change-requests` and its screenshot remain pending. No remote CI result is available.

**REQ-44/45 local implementation verification: 1 November 2026, Windows, Node.js 24.11.0.** `oxfmt --check .` passed for 368 files, `oxlint apps` passed, API/web/root-script TypeScript checks and API contract generation passed, the API production build passed, and the web production build passed. The API suite passed 866 tests and skipped 78 MongoDB integration tests because `MONGODB_TEST_URI` was not configured; the web suite passed 265 tests. The new isolated REQ-44/45 tests contributed 5 API and 2 web cases, and the pre-existing REQ-43 API and web tests passed unchanged. `pnpm check` did not produce output in this environment, so its constituent commands were run directly. No live database or browser review was performed; an updated staff-page screenshot and responsive/accessibility checks remain pending. No remote CI result is available.

**REQ-46 local implementation verification: 1 November 2026, Windows, Node.js 24.11.0.** `pnpm check` passed formatting on 371 files, lint, generated API/client contracts, API/web/root-script type checks, both production builds, 873 API tests and 266 web tests; 78 API MongoDB integration tests were skipped because `MONGODB_TEST_URI` is not configured. The isolated REQ-46 tests contributed 7 API and 1 web test; no existing test files were changed. The check used the available pnpm 12.8.1; this checkout declares pnpm 11.21.0, which could not be fetched because registry DNS was unavailable. Live database/browser review, responsive/accessibility checks and the refreshed `/slot-change-requests` screenshot remain pending. No remote CI result is available.

**Standard demo provisioning verification: 2 November 2026, Linux, Node.js 24.21.0, pnpm 11.21.0.** `pnpm check` passed formatting, lint, generated contracts, type checks, both builds, 970 API and 296 web tests; 105 MongoDB integration tests were skipped without `MONGODB_TEST_URI`. Separately, all 34 affected provisioning and authenticated demo acceptance tests passed on a disposable replica set with two workers. Earlier broad API runs exposed old fixture expectations and an overly broad timestamp assertion; those assertions were corrected and the affected suites rerun successfully. The broad run's other 1,074 tests passed; a new complete replica-set run after that final test correction was not performed. Existing development records were not provisioned or deleted. Browser testing on another contributor's machine remains pending.

**REQ-47 merge verification: 2 November 2026, Linux, Node.js 24.21.0, pnpm 11.21.0.** After integrating the latest `origin/main` (including REQ-24), `pnpm check` passed formatting on 395 files, lint, generated API/client contracts, API/web/script type checks, both builds, 970 API tests and 296 web tests. Its default run skipped 100 MongoDB integration tests without `MONGODB_TEST_URI`. A separate complete API run with `MONGODB_TEST_URI` and `--maxWorkers=2` passed all 1,070 tests in 90 files with no skips on a disposable replica set. Initial integration attempts exhausted the development MongoDB container's open-file limit and crashed it; the existing container was restarted and the testing account, schedule and three requests were verified intact. The successful rerun used a separate temporary container with `nofile=65536`; no development records were deleted. The user reported successful manual UI testing. The temporary demo CLI/package command and demo-only guide were removed; the testing account/database records and all automated tests were retained. Comprehensive device/zoom/reduced-motion review and a refreshed staff-page screenshot remain pending. Remote CI evidence is recorded on the PR when available.

**REQ-92 local verification: 1 November 2026, Windows, Node.js 26.8.1.** `pnpm check` passed format, lint, API generation, types, builds and 1,083 tests; 83 MongoDB integration tests were skipped without `MONGODB_TEST_URI`. The two REQ-92 MongoDB suites separately passed all 5 tests with a local replica set. A full replica-set check did not finish in this environment. `pnpm demo:init` passed twice on an isolated database containing legacy deferred charges with null/missing request IDs. Wallet button styling and component states are covered; live browser/device review and the refreshed Wallet screenshot remain pending. Node 24 parity and remote CI remain unverified.

**REQ-92 GitHub Actions incident: 1 November 2026.** The submitted run showed the MongoDB 8.0 container exiting before replica-set initialization. The logs omitted `uname -r` and `docker logs`, so the kernel cause is inferred. The workflow is pinned to Ubuntu 22.04 and now prints runner/container diagnostics on failure; the updated remote PR check still needs to run.

**Seed-change checks: 15 October 2026, on Node.js 24.11.0.** Formatting verification for the changed files, `pnpm lint`, `pnpm typecheck` and `pnpm build` passed. `pnpm check` stopped at the repository-wide formatting step, which reported 45 files needing formatting; none of the changed files were among them, and tests were not reached. The updated standard seeder has not been run against a database, so its resulting local records and refreshed deadline still need manual verification. No test files were changed.

The [Check workflow](.github/workflows/check.yml) runs on pull requests, starts a disposable MongoDB replica set, and runs `pnpm check` plus Compose validation. MongoDB startup diagnostics are enabled. The next remote PR run must establish the result for the runner pin; no remote green-build claim is made here.

Known issues, incomplete work and verification limits:

| Area                        | Current limitation / next action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Req 58                      | Staff preferences reads are implemented in the student drawer and timetable, with refresh and current-term isolation. Full draft creation/editing remains a Sprint 2 workflow; the read-only panel does not implement it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Sprint 2 workflows          | REQ-37 whole-schedule completion passes isolated unit and full-suite checks, but needs replica-set transaction and browser verification. REQ-40 request submission through REQ-47 staff slot-change request listing, search/filter, detail inspection and read-only group comparison are implemented with isolated tests; REQ-47 was manually tested successfully by the user on 2 November 2026; refreshed screenshots and broader browser/device coverage remain pending. REQ-92 confirmation is implemented for approved requests and tested against a local replica set; production approval/installment provisioning and usable-schedule activation remain unavailable. Slot approval and replacement workflows; advising draft building, processing and reopening; mandatory-removal review; other extra-hours decisions/payments/refunds; graduation plans/exit exams; OAuth calendar sync; reminders; pending-work and activity-export workflows are also unavailable end to end. Partial models or demo rows do not establish those features. |
| Academic records            | Broader Req 61 passed-attempt/null-metadata policy and the authority relationship between transcript results and profile completion records remain product questions. Demo candidate records are explicitly synthetic; no passing-grade policy is inferred.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Account administration      | Student activation controls exist in the roster drawer. Non-student account status is supported through the administrator API, but has no dedicated management screen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Email and external services | Local Mailpit captures reset and advisor-membership email. Outbox retries have automated coverage; delivery to real university SMTP and external payment/calendar services has not been verified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Demo deadlines              | The local demo initializer keeps the Winter 2026 advising and swap deadlines open until 31 January 2027 at 23:59:59 Cairo, before the term ends. Re-running `pnpm demo:init` refreshes both deadlines on the existing tagged demo term; untagged terms are not changed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Browser acceptance          | Historical Req-58 cases retain their recorded results. REQ-40–42 need a refreshed `/schedule` Advising Student screenshot; REQ-43–47 need a `/slot-change-requests` staff screenshot and live review at narrow, tablet and desktop widths. The prior Req-42 check recorded Docker Desktop's MongoDB engine as unavailable; no live database/browser review was run for REQ-43–46. Full screen-reader, forced-colors, reduced-motion, device and broad zoom validation remain pending. Component/API tests do not prove every browser scenario.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Performance                 | Account icons now use inline SVG and no longer import the approximately 970 kB symbols font. The production entry is about 289 kB (91 kB gzip); user-perceived performance has not been measured.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Licensing and attribution   | No project-wide license has been selected. Dependency/font notices are listed below; verify provenance of inherited design assets and record any additional tutorials used by contributors before submission.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

The [deslopification implementation report](docs/deslopification/11-implementation.md) records repaired defects and earlier evidence. Its 1,040-test count predates the additional demo coverage above. Deferred requirements are listed individually in [test scenarios](docs/test-scenarios.md#other-requirements--deferred-workflows).

REQ-24 duplication is implemented for Administrators. On 2 November 2026 the focused API duplication suite, offering HTTP/service/mutation/publication tests, term service tests and the duplication panel tests passed on Node with local MongoDB `mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true`. API and web `tsc --noEmit` passed. A full `pnpm check`, live browser pass and refreshed offerings screenshot were not run. Copied drafts stay unpublished until an Administrator publishes them.

Sprint 1 closeout removes the obsolete portable prototypes, Stitch HTML/design exports and empty Postman workspace scaffold. The workbook, running application, automated tests, application screenshots, attribution and review evidence remain. Historical reports describe the files present at their recorded baseline; retired design files are recoverable from Git history. A fresh closeout `pnpm check` on 11 October 2026, Node 24.13.0 and an isolated MongoDB 8.3 replica set, also passed all **1,079 tests with no skips** and both builds.

## Code Style

Chronos uses TypeScript and ES modules. Functions, variables and hooks use `camelCase` (`getOwnWallet`, `useAccount`); React components, classes, models and types use `PascalCase` (`TranscriptPage`, `StudentProfile`). Page/component filenames use `PascalCase.tsx`, while domain/service/helper filenames generally use `kebab-case.ts` (`academic-history-service.ts`). Named constants follow the surrounding module's convention; do not rename public contract values just to change their casing. Tests live beside their feature as `*.test.ts`, `*.test.tsx` or `*.integration.test.ts`.

Formatting is enforced by **Oxfmt** and lint by **Oxlint**. The current formatter produces two-space indentation, double-quoted TypeScript strings and semicolons; use `pnpm format` rather than formatting by hand. TypeScript checks both applications and root scripts.

[Contributor UI guidelines](AGENTS.md#ui-quality-responsive-smooth-and-specific-to-chronos) define the approved shell, shared visual conventions, purposeful motion and concrete checks against generic UI filler. Review affected pages and nested components at narrow phone, short viewport, tablet and desktop sizes, including transitions and applicable interaction states. The guidelines require reduced-motion support, accessible controls and honest reporting of pending browser checks. This instruction update changes no application behavior; its documentation formatting and links were validated separately from earlier application test runs.

- API domains live under `apps/api/src/domains/<area>/`; web pages use matching areas under `apps/web/src/pages/<area>/`. Share behavior through public domain services and typed page-local components. See [architecture](docs/architecture.md).
- Client styling uses **Tailwind CSS 4**, complete static utility names, the theme in `apps/web/src/style.css`, and shared groups in `apps/web/src/shared/ui/styles.ts`. Custom CSS is limited to fonts, global base rules and necessary animations. Required application entry HTML, CSS and font assets remain tracked.
- Backend Zod schemas and routes define the OpenAPI contract. Run `pnpm api:generate`; do not hand-edit the generated OpenAPI or client declaration files.
- Keep permission checks and academic rules on the backend. Use transactions and conditional writes for multi-record changes. Store timestamps as UTC instants and interpret deadlines/weekly slots in `Africa/Cairo`.

`.gitignore` excludes dependencies, builds, generated API contracts, test reports, disposable verification databases/caches, local environment files, Postman workspace metadata and editor/OS backups. Keep setup examples, the lockfile, requirement references, real API test collections, source HTML/CSS and required font/image assets tracked.

## Screenshots

These **eight screenshots were refreshed from the running application on 28 October 2026**, using fictional accounts in an isolated demo database. They are not prototype renders. The wallet illustrates seeded read-only transactions, not a working payment gateway.

### 1. Account access — `/login`, all roles (Req 1–2)

Captured 28 October 2026.

![Chronos login with GUC email and password fields](docs/screenshots/01-login.jpg)

The login layout was refreshed on 28 October 2026: warm-paper (`#fafaf7`) desktop split panel, an unboxed form framed by top and bottom hairlines, one password-reset link, no email-domain toggle buttons, responsive spacing and 16 px input text. Browser checks covered login at 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 and 1920 × 1080 (desktop screenshot captured at 1920 × 1080), and the initial reset screen at 390 × 844 and 1440 × 900.

### 2. Student home — `/`, Advising Student (Req 4–5, 31)

Captured 28 October 2026.

![Advising student dashboard with profile, today's sessions and notification preview](docs/screenshots/02-student-home.jpg)

### 3. Review-ready weekly timetable — `/timetable`, Advising Student (Req 31, 49)

Captured 28 October 2026.

![Weekly calendar with lectures, tutorials, labs, days off and export controls](docs/screenshots/03-weekly-timetable.jpg)

### 4. Attended-year transcript — `/transcript`, Advising Student (Req 55–56)

Captured 28 October 2026.

![Recorded Winter, Spring and Summer transcript results for a demo student](docs/screenshots/04-transcript.jpg)

### 5. Wallet history — `/wallet`, Advising Student (Req 89)

Captured 28 October 2026.

![Demo wallet showing EGP 450 balance and two fictional credit and debit transactions](docs/screenshots/05-wallet.jpg)

### 6. Course catalogue — `/courses`, Administrator (Req 18–21, 128)

Captured 28 October 2026.

![Administrator catalogue with course metrics, search, CSV import and course controls](docs/screenshots/06-course-catalogue.jpg)

### 7. Student roster — `/roster`, Coordinator (Req 6–8)

Captured 28 October 2026.

![Student roster with academic, advisor, workflow and account-status filters](docs/screenshots/07-student-roster.jpg)

### 8. Staff scheduling preferences — Coordinator, `/timetable?student=<account-id>`, Req 58

Captured 28 October 2026 with the non-blocking empty-preferences state beside the read-only timetable. Draft creation/editing remains a Sprint 2 workflow.

![Coordinator viewing the student preference empty state and weekly timetable](docs/screenshots/08-staff-scheduling-preferences.jpg)

Sprint 1 portable prototypes and Stitch exports were retired at sprint closeout. These screenshots record the implemented UI. The approved 28 October redesign replaces the earlier glass surfaces and floating dock; see the implementation record above.

REQ-40 adds conditional **Request Change** controls to the Advising Student `/schedule` review page, REQ-41 displays request history and responses, REQ-42 adds a **Withdraw** action for Pending requests, and REQ-43–45 provide the Advisor/Coordinator `/slot-change-requests` list with student/course search and status, Advisor, course and Cairo-date filters. REQ-46 adds a selectable list result and details dialog backed by `GET /api/requests/slot-change-requests/:id`; Advisors can open only requests from assigned advising students, while Coordinators can open any request. Details include student name/ID, populated course, current slot (including instructor and offering capacity), preference/response notes and status. The dialog reserves a placeholder for later review actions. Refreshed screenshots are pending because live authenticated browser review was not performed. Do not treat component/API tests as screenshot or browser evidence.

REQ-47 extends that same dialog with a read-only comparison from `GET /api/requests/slot-change-requests/:id/comparison`. It shows the live current component group separately from the request's submission snapshot, complete alternative groups, every meeting's room/instructor and capacity, effective group seats (the minimum across meetings), and explicit conflicting sessions. Full and clashing groups remain visible with independent reasons; malformed/incomplete candidate groups are excluded. Stale schedule identity/revision, removed assignments, unpublished/stale offerings or inconsistent timetable data return 409 rather than a misleading empty result. Advisor access uses the same assigned-student scope and masked 404 as REQ-46; Coordinator access is system-wide. Request status and deadlines do not gate this read. Source dependency REQ-45 is preserved; filtering is not required for the calculation. Comparison reserves no seats and provides no replacement selector, approval or reassignment; REQ-48 remains unavailable. Results describe observed reads rather than a transactional reservation, and later approval must revalidate. The user reported successful manual UI testing; a refreshed comparison screenshot and broader device/accessibility review remain pending.

## Tech/Framework Used

| Layer            | Technologies and purpose                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Database — M     | MongoDB 8 replica set and Mongoose 9 for document models, indexes and transactions.                                                |
| API — E / N      | Express 5 on Node.js 24; Better Auth for provisioned-account authentication, sessions and email OTP recovery.                      |
| Client — R       | React 19, React Router 8 and Vite 8 for client pages, routing, development and builds.                                             |
| Styling          | Tailwind CSS 4, local Plus Jakarta Sans and Material Symbols fonts, and shared utility/component patterns.                         |
| Client data      | TanStack React Query 5 for server state; Zustand 5 for client state; `openapi-fetch` for typed API calls.                          |
| Contracts/import | Zod 4, `@asteasolutions/zod-to-openapi`, `openapi-typescript` and `csv-parse`.                                                     |
| Email/PDF        | Nodemailer with local Mailpit; PDFKit with embedded DejaVu Sans for Unicode transcript PDFs. PDF.js verifies PDF content in tests. |
| Language/tooling | TypeScript 7 compiler and TypeScript 6 compiler API compatibility package, pnpm 11, Oxfmt and Oxlint.                              |
| Tests/CI         | Vitest 5, React Testing Library, Happy DOM, MongoDB integration suites, GitHub Actions and Docker Compose.                         |

Exact installed versions are pinned in [pnpm-lock.yaml](pnpm-lock.yaml); direct dependencies are declared in the [API](apps/api/package.json), [web](apps/web/package.json) and [root](package.json) manifests. Chronos currently has no Stripe or other payment-provider integration.

## Features

This is the current implemented feature inventory, not a claim that every workbook requirement has shipped. Future workflows are listed under Build Status; update this inventory as Sprint 2 work becomes usable and verified.

| Requirement(s)   | Feature and access                                                                                                                                                                                                                                                                                                                                                                                                                                           | Main page(s)                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 1–3              | Provisioned GUC sign-in, active-account enforcement, email OTP password reset and logout; no public signup.                                                                                                                                                                                                                                                                                                                                                  | `/login`, `/reset-password`                                            |
| 4–5              | Own role-specific profile, dashboard, notification preview/inbox, unread filtering, pagination and persistent read state.                                                                                                                                                                                                                                                                                                                                    | `/`, `/profile`, `/notifications`                                      |
| 6–10             | Coordinator/Administrator student roster, search, combined filters, details and Administrator account activation; Advisors have advising-only roster visibility.                                                                                                                                                                                                                                                                                             | `/roster`                                                              |
| 11–15            | Coordinator advisor lookup/add/remove, assignment/reassignment, membership email outbox and student-facing assigned advisor details.                                                                                                                                                                                                                                                                                                                         | `/accounts/advisors`, `/roster`, `/profile`                            |
| 16–17            | Administrator academic term/date/deadline creation and editing with backend validation.                                                                                                                                                                                                                                                                                                                                                                      | `/terms`                                                               |
| 18–21, 128       | Administrator catalogue CRUD, prerequisites, reference guards, CSV template, validated import preview and atomic import.                                                                                                                                                                                                                                                                                                                                     | `/courses`                                                             |
| 22–27            | Administrator term offerings and lecture/tutorial/lab slots, capacity/resource checks, publication controls and reference-preserving mutations. Deleting a slot from a published offering preserves every course-required session group. Administrators can duplicate a previous term's course, instructor, eligibility and slot structure into unpublished target drafts; existing target courses are skipped and room or instructor conflicts are flagged. | `/offerings`                                                           |
| 28–30            | Coordinator standard template creation/editing and atomic normal-student group assignment/reassignment with seat accounting.                                                                                                                                                                                                                                                                                                                                 | `/schedule-templates`, `/roster`                                       |
| 31–33, 40–46, 49 | Authorized weekly calendar/day list, registered courses/credit totals, assigned component details, workflow-dependent visibility, review-ready Advising Student single-slot requests and history/withdrawal, Advisor/Coordinator request listing/search/filters and scoped request-detail inspection, processed-schedule CSV download and print/save PDF.                                                                                                    | `/timetable`, `/schedule`, `/slot-change-requests`, `/timetable/print` |
| 34–39            | Eligible destination previews and anonymous eligible open requests, deadline-bound swap submission, Normal Student request history, withdrawal of the student's own open request, and transactional completion that exchanges both processed schedules.                                                                                                                                                                                                      | `/requests`, `/swaps` (alias)                                          |
| 50–54, 61        | Advisor advising roster/search/filters/details; authorized completed/current/remaining academic history; staff mandatory candidates from failed/unattended records and approved removal exclusions.                                                                                                                                                                                                                                                          | `/advising`, `/academic-history`; candidate API                        |
| 70–72            | Draft advising schedules list eligible published non-mandatory courses and let Advisor/Coordinator add or remove courses with optimistic draft revisions and atomic offering-seat accounting.                                                                                                                                                                                                                                                                | `/timetable?student=<id>`                                              |
| 55–56            | Attended-year transcripts with recorded original/makeup/retake results and Unicode PDF download; own Advising Student or authorized Advisor/Coordinator access.                                                                                                                                                                                                                                                                                              | `/transcript`                                                          |
| 57               | Own Advising Student scheduling preferences with priorities and deadline enforcement.                                                                                                                                                                                                                                                                                                                                                                        | `/scheduling-preferences`                                              |
| 58               | Advisor/Coordinator read-only student preferences: ranked variants, optional note, Cairo update time, refresh and non-blocking empty state.                                                                                                                                                                                                                                                                                                                  | `/timetable`, roster drawer                                            |
| 62               | Advisor or Coordinator creates an open draft schedule for an advising student in their current term while viewing submitted preferences. Preferences are optional and their absence does not block creation.                                                                                                                                                                                                                                                 | `/timetable`                                                           |
| 72               | Advisor or Coordinator removes one non-mandatory course from the selected advising student's draft timetable. Mandatory courses, and schedules that are ready for review or processed, stay unchanged.                                                                                                                                                                                                                                                       | `/timetable`                                                           |
| 83               | Advisor requests extra credit hours for an advising student, naming the courses and hours. Probation is rejected. Other students stay within the standard allowance plus three hours, or 34 when an accepted graduation plan exists, and never above 34. Repeated hours are priced at 1,000 EGP and new hours at 800 EGP. The request stays pending.                                                                                                         | `/advising`                                                            |
| 85               | Coordinator searches existing extra-hours requests by the student's GUC ID (`XX-XXXX`). The search returns every stored status for that advising student and does not change the request, schedule, or wallet.                                                                                                                                                                                                                                               | `/extra-hours`                                                         |
| 89               | Own Advising Student wallet balance and transaction-history reads.                                                                                                                                                                                                                                                                                                                                                                                           | `/wallet`                                                              |
| 92               | Advising Student confirms an approved extra-hours amount for the next installment; an outstanding charge and active course/hour record are created atomically without wallet or gateway debit. The usable advising schedule is not updated.                                                                                                                                                                                                                  | `/wallet`                                                              |
| Supporting tools | Repeatable demo initialization/cleanup, generated API contract, isolated integration testing, Cairo display formatting and responsive role navigation.                                                                                                                                                                                                                                                                                                       | CLI and shared application shell                                       |

Workflow status is calculated from recorded actions; it is not a manually editable label. Model availability and synthetic demo outcomes do not make draft processing, real payments or financial reversal workflows complete.

## Code Examples

These six function snippets are excerpts of the repository implementation. Source links give their surrounding imports, types and collaborators.

### 1. Require an active authenticated account

[Source: `requireAuth`](apps/api/src/infrastructure/auth-middleware.ts). Protected routes recheck account activity when using a session.

```ts
export function requireAuth(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    try {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session || !canAuthenticate(session.user)) {
        res.status(401).json({ message: "Authentication required." });
        return;
      }
      res.locals.user = session.user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
```

### 2. Check an inclusive university deadline

[Source: `isBeforeTermDeadline`](apps/api/src/domains/terms/service.ts). Deadlines are compared as instants; an action exactly at the deadline is allowed.

```ts
export function isBeforeTermDeadline(
  term: TermDeadlines,
  action: TermDeadlineAction,
  now: Date = new Date(),
) {
  return now.getTime() <= term[termDeadlineFields[action]].getTime();
}
```

### 3. Mark a recipient-owned notification read once

[Source: repository `markRead`](apps/api/src/domains/notifications/repository.ts). The conditional write preserves the first read timestamp; both queries check ownership.

```ts
async markRead(userId, id, readAt) {
  const updated = await model
    .findOneAndUpdate(
      { _id: id, recipientUserId: userId, readAt: null },
      { $set: { readAt } },
      { returnDocument: "after" },
    )
    .lean();
  const record = updated ?? (await model.findOne({ _id: id, recipientUserId: userId }).lean());
  return record ? toView(record) : null;
}
```

### 4. Return only the caller's wallet history

[Source: `getOwnWallet`](apps/api/src/domains/finance/service.ts). The route supplies the authenticated user ID; an empty wallet has a zero balance.

```ts
export async function getOwnWallet(userId: string): Promise<WalletSummary> {
  const transactions = await WalletTransaction.find({ userId })
    .sort({ occurredAt: -1, _id: -1 })
    .lean();

  return {
    balance: transactions[0]?.resultingBalance ?? 0,
    currency: "EGP",
    transactions: transactions.map((transaction) => ({
      id: transaction._id.toString(),
      type: transaction.type,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt.toISOString(),
      related: transaction.related,
      resultingBalance: transaction.resultingBalance,
    })),
  };
}
```

### 5. Display dates consistently in Cairo

[Source: `formatCairoDate`](apps/web/src/shared/ui/labels.ts). Shared formatting keeps stored UTC timestamps separate from university-local display.

```ts
export function formatCairoDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions,
  locale = "en-GB",
) {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "Africa/Cairo",
  }).format(typeof value === "string" ? new Date(value) : value);
}
```

### 6. Validate and record an advising slot-change request

[Source: `createSlotChangeRequest`](apps/api/src/domains/requests/service.ts). The service requires the authenticated Advising Student's exact review-ready schedule and deadline, validates the selected slot against the current schedule, then creates a Pending request without writing to schedule assignments.

```ts
if (
  weeklySchedule.availability !== "available" ||
  !schedule ||
  schedule.kind !== "advising" ||
  schedule.stage !== "review-ready" ||
  schedule.workflow.status !== "ready-for-student-review" ||
  schedule.blockingIssues.length > 0 ||
  student.currentAcademicTermId !== schedule.term.id
) {
  throw new SlotChangeRequestError(
    409,
    "Your completed schedule must be Ready for Student Review to request a slot change.",
  );
}

if (!isBeforeTermDeadline(term, "advising", deps.now())) {
  throw new SlotChangeRequestError(403, "The advising deadline for this term has passed.");
}

return deps.createSlotChangeRequest({
  requester: new Types.ObjectId(profile._id.toString()),
  academicTermId: schedule.term.id,
  scheduleId: schedule.id,
  scheduleRevision: schedule.revision,
  courseCode: currentSlot.courseCode,
  componentType: currentSlot.component,
  currentSlot: { ...currentSlot },
  preferenceNote: input.preferenceNote ?? "",
  status: "Pending",
});
```

### 7. Withdraw only an owned pending slot-change request

[Source: `withdrawSlotChangeRequest`](apps/api/src/domains/requests/service.ts). The status check provides a clear terminal-state error, while the conditional write repeats ownership and `Pending` in its filter to protect against concurrent review.

```ts
const ownedRequest = await deps.findOwnedSlotChangeRequestStatus(requestObjectId, requesterId);
if (!ownedRequest) throw new SlotChangeRequestError(404, "Slot-change request not found.");
if (ownedRequest.status !== "Pending") {
  throw new SlotChangeRequestError(409, "Only pending slot-change requests may be withdrawn.");
}

const withdrawnRequest = await deps.withdrawPendingSlotChangeRequest(requestObjectId, requesterId);
if (!withdrawnRequest) {
  throw new SlotChangeRequestError(409, "Only pending slot-change requests may be withdrawn.");
}
```

### 8. Scope staff slot-change requests by role

[Source: `getSlotChangeRequestsForStaff`](apps/api/src/domains/requests/service.ts). Coordinators pass no requester filter; Advisors first resolve only assigned advising-student profile IDs, and an Advisor with no assigned students receives an empty list.

```ts
if (caller.role !== "advisor" && caller.role !== "coordinator") {
  throw new SlotChangeRequestError(
    403,
    "Only Advisors and Coordinators may view advising-student slot-change requests.",
  );
}

let requesterIds =
  caller.role === "advisor" ? await deps.findAssignedAdvisingStudentProfileIds(caller.id) : null;
if (requesterIds?.length === 0) return [];

let requests: StaffSlotChangeRequestRecord[];
if (!hasFilters) {
  requests = await deps.findStaffSlotChangeRequests(requesterIds);
} else {
  let courseCode: string | undefined;
  if (filters?.course) {
    courseCode = (await deps.getCourseCodeById(filters.course)) ?? undefined;
    if (!courseCode) return [];
  }
}
```

The filtered service resolves a Coordinator's Advisor filter to that Advisor's advising-student profile IDs, combines search with exact status/course/date criteria, and interprets date boundaries in `Africa/Cairo`. An Advisor's requester scope always comes from the authenticated account.

### 9. Open request details within the staff member's permitted scope

[Source: `getStaffSlotChangeRequestById`](apps/api/src/domains/requests/service.ts). Advisors pass only their assigned advising-student profile IDs to the detail query; Coordinators pass `null` to read system-wide. A missing or out-of-scope request is consistently returned as 404.

```ts
const requesterIds =
  caller.role === "advisor" ? await deps.findAssignedAdvisingStudentProfileIds(caller.id) : null;
const request = await deps.findStaffSlotChangeRequestById(
  new Types.ObjectId(requestId),
  requesterIds,
);
if (!request) throw new SlotChangeRequestError(404, "Slot-change request not found.");
```

### 10. Defer an approved extra-hours charge to the next installment

[Source: `confirmDeferredExtraHours`](apps/api/src/domains/finance/service.ts). The outstanding charge, earliest upcoming installment link and course activation state are committed in one transaction; wallet and gateway records are untouched.

```ts
const installment = await UniversityInstallment.findOne({
  studentUserId: userId,
  status: "upcoming",
  dueAt: { $gte: now },
})
  .sort({ dueAt: 1, _id: 1 })
  .session(session);
if (!installment)
  throw new ExtraHoursSettlementError(404, "No upcoming university installment was found.");

const [charge] = await DeferredCharge.create(
  [
    {
      studentUserId: userId,
      seedTag: request.seedTag ?? null,
      requestId: request._id,
      installmentId: installment._id,
      amount: request.totalCost,
      status: "outstanding",
      confirmedAt,
    },
  ],
  { session },
);
if (!charge) throw new Error("Deferred charge was not created.");
```

### 11. Copy an offering into another term without its enrollment

[Source: `buildDuplicatedOffering`](apps/api/src/domains/offerings/service.ts). Duplication builds a new unpublished draft from an allow-list. Slot identifiers are new, assigned-student counts start at zero, and publication, revision and seed history are not copied.

```ts
return {
  academicTermId,
  courseCode: source.courseCode,
  revision: 1,
  published: false,
  instructors: [...source.instructors],
  eligibleGroups: source.eligibleGroups.flatMap((group) =>
    group.major && group.semester ? [{ major: group.major, semester: group.semester }] : [],
  ),
  slots: source.slots.map((slot) => ({
    id: randomUUID(),
    component: slot.component,
    groupNumber: slot.groupNumber,
    sessionNumber: slot.sessionNumber,
    day: slot.day,
    startTime: slot.startTime,
    endTime: slot.endTime,
    room: slot.room,
    instructor: slot.instructor ?? null,
    maximumCapacity: slot.maximumCapacity,
    assignedStudentCount: 0,
  })),
};
```

### 12. Keep a mandatory course on an advising draft

[Source: `removeAdvisingDraftCourse`](apps/api/src/domains/schedules/draft-course-removal.ts). Removal uses the REQ-61 candidate list. A failed or unattended course stays on the draft unless an approved removal has already taken it off that list.

```ts
const candidates = await deps.getMandatoryCandidates(student.id);
if (!candidates) throw new DraftCourseRemovalError("Advising student not found.", 404);
if (candidates.candidates.some((candidate) => normalizeCourseCode(candidate.courseCode) === target))
  throw new DraftCourseRemovalError(
    "Mandatory courses cannot be removed from the draft schedule.",
    409,
  );
```

### 13. Cap extra credit hours before creating a pending request

[Source: `maximumTotalHours`](apps/api/src/domains/finance/extra-credit-hours.ts). Probation blocks the request. A student without an accepted graduation plan is limited to the semester standard allowance plus three hours, and every eligible student is limited to 34.

```ts
if (input.standing === "probation") {
  return { blockedReason: "Probation students cannot receive extra credit hours." };
}
const allowance = calculateCreditHourAllowance(input.semester, input.standing);
if (input.graduatingWithinOneYear) {
  return {
    maximumTotalHours: ABSOLUTE_MAXIMUM_HOURS,
    standardAllowance: allowance?.standardHours ?? null,
  };
}
```

### 14. Search extra-hours requests by GUC student ID

[Source: `searchByStudentId`](apps/api/src/domains/finance/extra-credit-hours.ts). The Coordinator enters the profile student ID, not the account id. An exact `XX-XXXX` match resolves the advising student, then the existing extra-hours collection is read. A missing student or a student with no requests returns an empty list.

```ts
const students = await searchDeps.findStudentsByStudentId(studentId);
if (students.length === 0) return [];
const studentsById = new Map(students.map((student) => [student.id, student]));
const records = await searchDeps.listRequests([...studentsById.keys()]);
```

## Installation

Install **Git**, **Node.js 24 LTS**, **pnpm 11.21.0**, and **Docker Desktop with Compose**. Compose supplies MongoDB 8 as a replica set and Mailpit. An existing local replica set and SMTP capture server may be configured instead. A standalone MongoDB server cannot exercise the transaction workflows. Dependencies are installed through pnpm; no separate global React/Express installation is needed.

### Start locally

From PowerShell, clone the repository and install the locked dependencies:

```powershell
git clone https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah.git
Set-Location Kolo-3ala-Allah
pnpm install --frozen-lockfile
if (-not (Test-Path apps/api/.env)) {
  Copy-Item apps/api/.env.example apps/api/.env
}
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value into `BETTER_AUTH_SECRET` in `apps/api/.env`; do not commit that file. The API loads it automatically. Leave the local defaults below unless your ports/origins differ:

| Variable                                | Local value / purpose                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| `PORT`                                  | `4000`, API port.                                                                        |
| `BETTER_AUTH_SECRET`                    | Your generated secret, at least 32 characters.                                           |
| `BETTER_AUTH_URL`                       | `http://localhost:4000`, auth origin.                                                    |
| `WEB_ORIGIN`                            | `http://localhost:5173`, allowed client origin.                                          |
| `MONGODB_URI`                           | `mongodb://localhost:27017/chronos?replicaSet=rs0&directConnection=true`.                |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `127.0.0.1`, `1025`, `false` for local Mailpit.                                          |
| `SMTP_FROM`                             | `Chronos <no-reply@guc.edu.eg>`, local sender label.                                     |
| `SMTP_USER`, `SMTP_PASSWORD`            | Optional for a separately configured SMTP server; not needed for Mailpit.                |
| `SEED_USER_PASSWORD`                    | Your chosen 8–128 character demo password, supplied only when initializing new accounts. |

Start Docker Desktop, then run:

```powershell
docker compose up -d
docker compose wait mongo-init
$env:SEED_USER_PASSWORD = Read-Host 'Choose a local demo password (8–128 characters)'
pnpm demo:init
Remove-Item Env:SEED_USER_PASSWORD
pnpm dev
```

Open the client at **http://localhost:5173**, API health at **http://localhost:4000/api/health**, and captured email at **http://localhost:8025**. The web development proxy forwards `/api` to port 4000. `pnpm dev` regenerates contracts before launching both apps. Wait for `mongo-init` to complete successfully before seeding. MongoDB and Mailpit ports bind to loopback in [compose.yaml](compose.yaml).

Stop development with Ctrl+C; `docker compose stop` stops the local infrastructure while preserving its volumes. `pnpm build` generates contracts and produces both applications' build output; `pnpm --filter @chronos/api start` runs the built API. For client build inspection, `pnpm --filter @chronos/web preview` serves the assets; its preview server is not a configured production API proxy. Production hosting, HTTPS, public origins and SMTP need separate deployment configuration.

### Workspace and commands

| Location              | Purpose                                                                                |
| --------------------- | -------------------------------------------------------------------------------------- |
| `apps/api`            | Express API, backend domains, generated OpenAPI and transcript assets.                 |
| `apps/web`            | Vite/React application, domain pages and shared UI/API types.                          |
| `scripts`             | Demo creation/deletion entry points.                                                   |
| `docs`                | Architecture, feature documentation, screenshots and requirement-based test scenarios. |
| `.agent/requirements` | Authoritative extracted workbook and original course workbook.                         |

| Command                               | Purpose                                                      |
| ------------------------------------- | ------------------------------------------------------------ |
| `pnpm dev`                            | Generate contracts and start API/web development servers.    |
| `pnpm demo:init` / `pnpm demo:delete` | Add missing tagged demo data / remove tagged fixtures.       |
| `pnpm api:generate`                   | Generate OpenAPI and client types from backend declarations. |
| `pnpm format` / `pnpm format:check`   | Apply / verify repository formatting.                        |
| `pnpm lint` / `pnpm typecheck`        | Check code lint / API, web and script types.                 |
| `pnpm test:all`                       | Run API and web tests.                                       |
| `pnpm check`                          | Run formatting, lint, types, tests and builds.               |
| `pnpm build`                          | Generate contracts and build both applications.              |

## API References

Base URL for local development: `http://localhost:4000/api`. Except health and authentication entry points, routes require the session cookie set by sign-in. Mutation requests must use the configured client `Origin` where the route enforces it. Roles are checked on the backend. User IDs in route parameters are returned account IDs, not university student IDs such as `64-10003`.

| Method and route                                                      | Access                                                             | Behavior / example                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                                                     | Public                                                             | Technical health response.                                                                                                                                                                                                                                                                                                                                                                                                               |
| `POST /api/auth/sign-in/email`                                        | Provisioned active account                                         | Body `{ "email": "chronos.normal-student@student.guc.edu.eg", "password": "<your-local-password>" }`; creates the session.                                                                                                                                                                                                                                                                                                               |
| `POST /api/auth/email-otp/request-password-reset`                     | Recovery entry point                                               | Body `{ "email": "<GUC-email>" }`; request a captured local reset email.                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /api/auth/sign-out`                                             | Session holder                                                     | Revoke session; include a trusted Origin.                                                                                                                                                                                                                                                                                                                                                                                                |
| `GET /api/accounts/profile`                                           | All authenticated roles                                            | Own role-specific profile; no target selector.                                                                                                                                                                                                                                                                                                                                                                                           |
| `GET /api/accounts/students?search=64-10002`                          | Coordinator/Administrator; Advisor restricted to advising students | Search/filter roster and read workflow state.                                                                                                                                                                                                                                                                                                                                                                                            |
| `PATCH /api/accounts/users/:id/status`                                | Administrator                                                      | Body `{ "active": false }` or `{ "active": true }`; change account status.                                                                                                                                                                                                                                                                                                                                                               |
| `GET /api/notifications?filter=unread&limit=20`                       | All authenticated roles                                            | Own inbox page, unread count and pagination cursor.                                                                                                                                                                                                                                                                                                                                                                                      |
| `PATCH /api/notifications/:id/read`                                   | Recipient                                                          | Persist first read time; foreign/missing ID returns 404.                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /api/terms`                                                     | Administrator                                                      | Create a validated term; 201 success, 400 invalid data, 409 duplicate year/season.                                                                                                                                                                                                                                                                                                                                                       |
| `POST /api/offerings/duplications`                                    | Administrator                                                      | Body `{ "sourceAcademicYear": "2025/2026", "sourceSeason": "winter", "targetAcademicTermId": "<existing-term-id>" }`. Copies previous-term offerings as unpublished drafts, skips courses already in the target, and returns room/instructor conflicts. 400 for a missing term, same term, or a source that does not start earlier. Other roles receive 403.                                                                             |
| `GET /api/courses`                                                    | All authenticated roles                                            | Catalogue read; import template/preview/commit routes share this area.                                                                                                                                                                                                                                                                                                                                                                   |
| `GET /api/schedules/me`                                               | Authenticated account                                              | Own weekly schedule availability and authorized visible assignments.                                                                                                                                                                                                                                                                                                                                                                     |
| `POST /api/requests/slot-change-requests`                             | Advising Student                                                   | Body identifies `courseCode`, `componentType`, `currentSlotId`, and optional `preferenceNote`. 201 creates Pending only for an exact review-ready current slot before the advising deadline; 400 invalid/stale slot, 403 role/deadline, 409 schedule state.                                                                                                                                                                              |
| `GET /api/requests/slot-change-requests/mine`                         | Advising Student                                                   | Lists only the caller's requests with course/current-slot details, status, preference/response notes, and approved replacement slot. 403 for other roles; 404 if the student profile is missing.                                                                                                                                                                                                                                         |
| `GET /api/requests/slot-change-requests`                              | Advisor / Coordinator                                              | Lists advising-student requests with student, course, component, current slot, status and submission time. Optional `search` (student ID/name/course code), `status`, `advisor` (Coordinator only), `course` (course ID), `date` or `startDate`/`endDate` filters combine. Advisors remain limited to assigned advisees; other roles receive 403 and invalid filters receive 400.                                                        |
| `GET /api/requests/slot-change-requests/:id`                          | Advisor / Coordinator                                              | Returns the selected request with student name/ID, full course details, current slot and offering capacity, preference/response notes and status. Advisors are scoped to assigned advising students; outside-scope/missing IDs return 404, malformed IDs 400, and other roles 403.                                                                                                                                                       |
| `GET /api/requests/slot-change-requests/:id/comparison`               | Advisor / Coordinator                                              | Read-only complete-group comparison with raw slot IDs, per-meeting capacities, minimum group seats and structured clashes. Same assigned-student scope as details; 400 invalid ID, 401 unauthenticated, 403 other roles, masked 404, 409 stale/inconsistent schedule. Contract: [generated OpenAPI](apps/api/openapi.json).                                                                                                              |
| `PATCH /api/requests/slot-change-requests/:id/withdraw`               | Advising Student                                                   | Withdraws only an owned Pending request. 400 invalid ID, 403 other roles, 404 not found/not owned, 409 terminal status or concurrent review.                                                                                                                                                                                                                                                                                             |
| `POST /api/requests/swap-requests`                                    | Normal Student                                                     | Select desired groups; server derives current group/schedule. 201 created, 403 deadline/role denial, 409 existing active request.                                                                                                                                                                                                                                                                                                        |
| `GET /api/requests/swap-requests/mine`                                | Normal Student                                                     | Lists own submitted/completed requests, dates, statuses, and current/desired group details. 403 for other roles.                                                                                                                                                                                                                                                                                                                         |
| `GET /api/requests/swap-requests/eligible`                            | Normal Student                                                     | Lists anonymous Open requests targeting the viewer's group after exact course-set, academic-term and processed-schedule checks; requester identity is omitted. 403 for other roles.                                                                                                                                                                                                                                                      |
| `PATCH /api/requests/swap-requests/:id/withdraw`                      | Normal Student                                                     | Withdraws only an owned Open request. 400 invalid ID, 403 other roles, 404 not found/not owned, 409 already closed or concurrently changed.                                                                                                                                                                                                                                                                                              |
| `POST /api/requests/swap-requests/:id/complete`                       | Normal Student                                                     | Checks deadline, Open status, matching course set/term/cohort and both processed schedules, then atomically exchanges group/template/slot assignments and completes the request. 403 deadline/role, 404 missing, 409 stale/concurrent.                                                                                                                                                                                                   |
| `GET /api/advising/students/:id/mandatory-course-candidates`          | Advisor/Coordinator                                                | Failed/unattended mandatory candidates with approved-removal exclusions.                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /api/schedules/students/:studentId/draft`                       | Advisor / Coordinator                                              | Creates an open draft schedule (revision 1, workflow action "draft", and initial validation) for an advising student in their current term. Any submitted preferences remain displayed and optional. 400 for an invalid ID or non-advising student; 401 unauthenticated; 403 for untrusted origins or other roles; 404 when the student or current term is missing; 409 when a schedule already exists in the current term.              |
| `GET /api/schedules/students/:studentId/eligible-draft-courses`       | Advisor / Coordinator                                              | Lists published, prerequisite-eligible, season/current-term eligible non-mandatory courses not already on the advising draft. 400 for non-advising students or malformed IDs; 403 for role/scope denial; 404 for missing student/current term/draft; 409 for a non-draft schedule.                                                                                                                                                       |
| `POST /api/schedules/students/:studentId/draft-courses`               | Advisor / Coordinator                                              | Body `{ "courseCode", "expectedRevision" }`. Atomically adds one eligible course, assigns an available required teaching group, and increments the draft revision. 400 invalid input/student; 403 role/scope; 404 missing student/draft/offering; 409 ineligible, mandatory, duplicate, stale, or seat-unavailable course.                                                                                                               |
| `DELETE /api/schedules/students/:studentId/draft-courses/:courseCode` | Advisor / Coordinator                                              | Body `{ "expectedRevision": 1 }`. Removes one non-mandatory course from that advising student's current draft, including its assignment and required-course entry, and releases reserved seats. 400 for an invalid id, course code, revision, or normal student; 403 for other roles; 404 when the student, draft, or course is missing; 409 for a mandatory course, a non-draft schedule, or a stale revision.                          |
| `POST /api/finance/extra-hours`                                       | Advisor                                                            | Body `{ "studentId", "courseCodes", "requestedHours" }`. Creates a pending extra-credit-hours request. The server derives probation, allowance, graduation status, repeat pricing and total cost. 400 for probation, a missing course, hours that do not match the courses, or a total above the allowance or 34. 403 for other roles. 404 when the target is missing or is not an advising student. `studentId` here is the account id. |
| `GET /api/finance/extra-hours?studentId=64-12345`                     | Coordinator                                                        | Searches extra-hours requests by the GUC student ID (`XX-XXXX`). Returns every matching status, or an empty list when the student or requests are absent. 400 for a missing, blank, malformed, or repeated student ID. Other roles receive 403. Unauthenticated and inactive accounts receive 401. The search does not change stored records.                                                                                            |
| `GET /api/transcripts/me?academicYear=2025%2F2026`                    | Advising Student                                                   | Own selected-year transcript; PDF route is `/api/transcripts/me/pdf?academicYear=2025%2F2026`.                                                                                                                                                                                                                                                                                                                                           |
| `GET /api/finance/wallet`                                             | Advising Student                                                   | Own EGP balance and transaction history; other roles receive 403.                                                                                                                                                                                                                                                                                                                                                                        |
| `GET /api/finance/extra-hours/approved`                               | Advising Student                                                   | Own approved extra-hours requests awaiting settlement, with itemized courses and prices; other roles receive 403.                                                                                                                                                                                                                                                                                                                        |
| `POST /api/finance/extra-hours/{id}/defer`                            | Advising Student                                                   | Creates one outstanding deferred charge on the earliest upcoming installment and activates the approved course/hour records atomically. Wallet/gateway are unchanged. 404 if request/installment is unavailable, 409 if already settled.                                                                                                                                                                                                 |
| GET `/api/advising/students/{studentId}/preferences`                  | Advisor / Coordinator                                              | Current-term ranked preferences, revision, note and update time; no submission returns revision 0 and an empty list. Invalid ID 400, other roles 403, missing advising student/term 404. Reads preserve academic and schedule state.                                                                                                                                                                                                     |

The complete generated contract is [apps/api/openapi.json](apps/api/openapi.json); typed client declarations are [schema.d.ts](apps/web/src/shared/api/schema.d.ts). Authentication details are in [authentication](docs/authentication.md), notification integration in [notifications](docs/notifications.md), and schedule visibility in [schedules](docs/schedules.md). Better Auth's generic API is deliberately limited to supported account entry points; do not assume public signup or arbitrary auth endpoints are exposed.

## Tests

Chronos uses **Vitest**, React Testing Library and Happy DOM for automated tests; MongoDB integration tests run against real disposable replica-set databases. Postman/Jest screenshots are not supplied because those are not the project's test tools.

To repeat the complete check with persistence and transaction tests:

```powershell
docker compose up -d
docker compose wait mongo-init
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm check
Remove-Item Env:MONGODB_TEST_URI
```

Without `MONGODB_TEST_URI`, MongoDB suites skip; record that explicitly instead of treating the result as full verification. Integration suites create randomly named test databases and guard cleanup against non-test names. Use a local test replica set, not a shared environment. The demo acceptance suite signs in all 18 users at a paced rate, so its startup takes about a minute.

These are examples of **existing executable tests**. The historical complete run above predates REQ-36–43; later requirement-specific verification is recorded in Build Status.

| Test / requirement                                    | What is exercised and expected                                                                                                                                                                                                                                                                                               | Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo sign-in (1, 4)                                   | All 18 demo actors authenticate and receive matching own profiles.                                                                                                                                                                                                                                                           | [demo-scenarios.integration.test.ts](apps/api/src/infrastructure/demo-scenarios.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                |
| Notification persistence (5)                          | Concurrent publish deduplicates messages; repeated reads preserve the first read time; rollback leaves no delivered row.                                                                                                                                                                                                     | [repository.integration.test.ts](apps/api/src/domains/notifications/repository.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Advisor reassignment (14)                             | Narrow assignment updates preserve history; eligibility races and unauthorized staff writes are rejected.                                                                                                                                                                                                                    | [req14-advisor-assignment.test.ts](apps/api/src/domains/accounts/req14-advisor-assignment.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| CSV import (128)                                      | Invalid/self/circular prerequisites produce errors without writes; concurrent import and failure rollback are atomic.                                                                                                                                                                                                        | [import.integration.test.ts](apps/api/src/domains/courses/import.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Standard group seats (30)                             | Valid assignment produces readable processed schedules; only one concurrent assignment can reserve the last seat; failed persistence rolls it back.                                                                                                                                                                          | [standard-group-assignment.integration.test.ts](apps/api/src/domains/schedules/standard-group-assignment.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                       |
| Swap submission (35)                                  | Stored current group/schedule is server-derived; deadline checks, roles and the single-active-request rule are enforced.                                                                                                                                                                                                     | [req35-swap-request.test.ts](apps/api/src/domains/requests/req35-swap-request.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Own swap history (38)                                 | Requester lookup uses the student's ObjectId; current and desired group templates are populated, status and submission time are returned, and other roles are denied.                                                                                                                                                        | [req38-my-swap-requests.test.ts](apps/api/src/domains/requests/req38-my-swap-requests.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Eligible anonymous swap requests (36)                 | Only fully processed same-term students with an exact matching course-code set are included; responses omit requester account/profile identity.                                                                                                                                                                              | [req36-eligible-swap-requests.test.ts](apps/api/src/domains/requests/req36-eligible-swap-requests.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                          |
| Withdraw swap request (39)                            | Only the owner may withdraw an Open request; terminal statuses are rejected, and the status update condition includes both owner and Open state.                                                                                                                                                                             | [req39-withdraw-swap-request.test.ts](apps/api/src/domains/requests/req39-withdraw-swap-request.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                            |
| Complete swap request (37)                            | Deadline, role, term, exact course set, cohort, processed schedules and template references are checked; one transaction exchanges both group/template/slot assignments, records workflow revisions, completes the request and withdraws remaining Open requests for both participants.                                      | [completion tests](apps/api/src/domains/requests/req37-complete-swap-request.test.ts), [stale-request cleanup](apps/api/src/domains/requests/req37-stale-open-request-cleanup.test.ts)                                                                                                                                                                                                                                                                                                                              |
| Slot-change request (40)                              | Only an Advising Student with an exact review-ready current slot before the advising deadline can create a Pending request; role/state/deadline/slot failures are rejected, and the schedule assignment is untouched.                                                                                                        | [API service](apps/api/src/domains/requests/req40-slot-change-request.test.ts), [HTTP route](apps/api/src/domains/requests/req40-slot-change-request.routes.test.ts), [web form](apps/web/src/pages/schedules/req40-slot-change.test.tsx)                                                                                                                                                                                                                                                                           |
| Own slot-change request history (41)                  | Requests are scoped to the authenticated Advising Student; all statuses, course/current-slot details, notes, and an Approved replacement slot are returned. Other roles are denied.                                                                                                                                          | [API service](apps/api/src/domains/requests/req41-my-slot-change-requests.test.ts), [HTTP route](apps/api/src/domains/requests/req41-my-slot-change-requests.routes.test.ts), [web panel](apps/web/src/pages/schedules/req41-slot-change-requests.test.tsx)                                                                                                                                                                                                                                                         |
| Withdraw slot-change request (42)                     | Only an owned Pending request can be withdrawn; approved/rejected/withdrawn or concurrently reviewed requests are rejected, and the web action is hidden for terminal statuses.                                                                                                                                              | [API service](apps/api/src/domains/requests/req42-withdraw-slot-change-request.test.ts), [HTTP route](apps/api/src/domains/requests/req42-withdraw-slot-change-request.routes.test.ts), [web panel](apps/web/src/pages/schedules/req42-slot-change-withdraw.test.tsx)                                                                                                                                                                                                                                               |
| Staff slot-change request list/search/filters (43–45) | Advisors receive requests for assigned advising-student profiles only; Coordinators receive all or filter by Advisor. Search matches student ID, name or course code; exact status/course and Cairo submission-date filters combine; other roles are denied.                                                                 | [REQ-43 API service](apps/api/src/domains/requests/req43-staff-slot-change-requests.test.ts), [REQ-43 HTTP route](apps/api/src/domains/requests/req43-staff-slot-change-requests.routes.test.ts), [REQ-44/45 API service](apps/api/src/domains/requests/req44-45-staff-slot-change-search-filter.test.ts), [REQ-44/45 HTTP route](apps/api/src/domains/requests/req44-45-staff-slot-change-search-filter.routes.test.ts), [REQ-44/45 page](apps/web/src/pages/requests/req44-45-staff-slot-change-filters.test.tsx) |
| Staff slot-change request details (46)                | Selecting a result opens populated request details; Coordinators can view any request, while Advisors are restricted to assigned advising students. Includes current slot capacity and leaves review actions as a placeholder.                                                                                               | [API service](apps/api/src/domains/requests/req46-staff-slot-change-request-details.test.ts), [HTTP route](apps/api/src/domains/requests/req46-staff-slot-change-request-details.routes.test.ts), [staff page](apps/web/src/pages/requests/req46-staff-slot-change-request-details.test.tsx)                                                                                                                                                                                                                        |
| Transcript PDF (56)                                   | PDF is parseable, Arabic/accented text survives extraction, long rows wrap across pages and an empty transcript is supported.                                                                                                                                                                                                | [pdf.test.ts](apps/api/src/domains/transcripts/pdf.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Mandatory demo fixtures (52, 61)                      | Failed/unattended candidates, duplicate attempts, approved exclusions, pending filters, rerun preservation and unrelated-record cleanup are verified.                                                                                                                                                                        | [demo-records.integration.test.ts](apps/api/src/domains/advising/demo-records.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Staff preferences (58)                                | Latest revision/order/timestamp, current-term isolation, post-deadline reads, role gating, refresh and empty-state timetable visibility.                                                                                                                                                                                     | [API persistence](apps/api/src/domains/advising/preferences-persistence.integration.test.ts), [staff UI](apps/web/src/pages/schedules/schedules-preferences-staff.test.tsx)                                                                                                                                                                                                                                                                                                                                         |
| Remove non-mandatory draft course (72)                | Advisor and Coordinator remove one non-mandatory course from an advising draft. Mandatory, review-ready, processed, missing, stale, and unauthorized attempts leave that schedule unchanged.                                                                                                                                 | [MongoDB integration](apps/api/src/domains/schedules/req72-remove-draft-course.integration.test.ts), [HTTP boundary](apps/api/src/domains/schedules/req72-remove-draft-course.routes.test.ts), [timetable UI](apps/web/src/pages/schedules/req72-remove-draft-course.test.tsx)                                                                                                                                                                                                                                      |
| Extra credit hours request (83)                       | An Advisor creates a pending request for an advising student. Probation, the standard allowance plus three, the 34-hour cap, repeat and new prices, and role checks are enforced. The schedule and wallet are not changed.                                                                                                   | [Service tests](apps/api/src/domains/finance/req83-extra-credit-hours.test.ts), [MongoDB persistence](apps/api/src/domains/finance/req83-extra-credit-hours.integration.test.ts), [HTTP boundary](apps/api/src/domains/finance/req83-extra-credit-hours.routes.test.ts), [student-details form](apps/web/src/pages/accounts/components/ExtraCreditHoursForm.test.tsx)                                                                                                                                               |
| Extra-hours search (85)                               | A Coordinator searches by GUC student ID and receives every stored request for that advising student. Unknown IDs and students without requests return an empty list. Other roles are denied, and the search does not change the request, student, or wallet.                                                                | [Service tests](apps/api/src/domains/finance/req85-extra-hours-search.test.ts), [MongoDB persistence](apps/api/src/domains/finance/req85-extra-hours-search.integration.test.ts), [HTTP boundary](apps/api/src/domains/finance/req85-extra-hours-search.routes.test.ts), [Coordinator page](apps/web/src/pages/finance/ExtraHoursSearchPage.test.tsx)                                                                                                                                                               |
| Offering deletion (26)                                | Deleting the last required session from a published offering is rejected before writing; draft offerings can remove their last slot.                                                                                                                                                                                         | [service tests](apps/api/src/domains/offerings/service.test.ts), [MongoDB persistence](apps/api/src/domains/offerings/mutation.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                 |
| Duplicate offerings (24)                              | An administrator copies a previous term's course, instructor, eligibility and slot structure into new unpublished drafts. Existing target courses are skipped, capacity is recalculated, and room or instructor conflicts are flagged without changing the copied structure. Schedules and requests stay on the source term. | [HTTP boundary](apps/api/src/domains/offerings/routes.test.ts), [MongoDB duplication](apps/api/src/domains/offerings/duplication.integration.test.ts), [duplication panel](apps/web/src/pages/offerings/components/DuplicateOfferingsPanel.test.tsx)                                                                                                                                                                                                                                                                |
| Deferred installment confirmation (92)                | Concurrent/repeated confirmation cannot duplicate the charge; no upcoming installment rolls back; wallet remains unchanged; legacy null/missing request references do not break index creation.                                                                                                                              | [transaction tests](apps/api/src/domains/finance/req92-deferred.integration.test.ts), [seeded demo tests](apps/api/src/domains/finance/req92-demo.integration.test.ts), [Wallet UI tests](apps/web/src/pages/finance/WalletPage.test.tsx)                                                                                                                                                                                                                                                                           |
| Slot comparison (47)                                  | Complete lecture/tutorial/lab groups, independent seats/clashes, adjacency, replaced-group exclusion, stale-state failures, read-only persistence and Advisor scope. UI covers multi-meeting rendering, loading/empty/error/retry and request switching.                                                                     | [API service tests](apps/api/src/domains/requests/req47-slot-comparison.test.ts), [HTTP tests](apps/api/src/domains/requests/req47-slot-comparison.routes.test.ts), [UI tests](apps/web/src/pages/requests/components/SlotChangeComparison.test.tsx)                                                                                                                                                                                                                                                                |

A focused run, after setting `MONGODB_TEST_URI`, is:

```powershell
pnpm --filter @chronos/api exec vitest run src/infrastructure/demo-scenarios.integration.test.ts
```

The [manual scenario guide](docs/test-scenarios.md#tests-by-requirement) gives all Sprint 1 requirements separate test sections, IDs such as `REQ-001-01`, actors, setup, steps, expected outcomes and results. Manual results are marked Passed only for the explicitly recorded Req-58 browser checks; the remaining cases are Pending until executed; deferred requirements are not marked Passed. Screenshots in this README establish the appearance of those captured views, not completion of every test.

## How to Use

1. Follow Installation, initialize demo data and open the client. Sign in with the local password chosen for initialization and one of these primary accounts:

   | Role             | Email                                         | Start with                                                                                                     |
   | ---------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
   | Normal Student   | `chronos.normal-student@student.guc.edu.eg`   | Processed timetable, registered courses, destination previews.                                                 |
   | Normal Student   | `chronos.normal-student-2@student.guc.edu.eg` | Processed Group 2 timetable for swap testing.                                                                  |
   | Advising Student | `chronos.advising-student@student.guc.edu.eg` | Review-ready timetable, history, transcript and preferences.                                                   |
   | Advisor          | `chronos.advisor@guc.edu.eg`                  | Advising roster, filters, permitted student details/history.                                                   |
   | Coordinator      | `chronos.coordinator@guc.edu.eg`              | Student roster, advisor management, standard templates/group assignment, and extra-hours search by student ID. |
   | Administrator    | `chronos.administrator@guc.edu.eg`            | Terms, catalogue/import, offerings and student account status.                                                 |

2. Advisors and Coordinators can open an advising student roster drawer or `/timetable?student=<account-id>` to consult submitted preferences. Submit priorities through the student `/scheduling-preferences` page before the advising deadline; use **Refresh preferences** to retrieve subsequent updates. Preferences never override academic rules. Draft creation/editing remains a Sprint 2 workflow.
3. Use the role-specific desktop sidebar or **Open navigation** menu on phones. Open Notifications from the header bell and your own profile from **My profile** or Home. Select a calendar meeting for full details; phones initially show the Day list. An Advising Student with a completed review-ready schedule may request a slot change from `/schedule` before the advising deadline and review request status and staff responses in the same page. Staff select students from their permitted rosters; backend permissions still apply to direct API calls.
4. For a processed advising schedule and a multi-page inbox, use `chronos.advising-student-2@student.guc.edu.eg`. Additional advising accounts are `advising-student-2` through `advising-student-11`; Advisors `-2` through `-5` complete the staff matrix. See [the historical demo identity matrix](docs/test-scenarios.md#demo-login-matrix).
5. Request password reset on `/reset-password` and inspect the local code in Mailpit. Local capture does not send email to real GUC inboxes.
6. Run each mutating evaluation in the [isolated scenario database](docs/test-scenarios.md#how-to-run-against-an-isolated-database). Restore fresh fixtures between scenarios whose changes conflict; group assignment to Group 2 affects a later Group 1 swap test.
7. Administrators open **Course offerings**, choose a previous source academic year and season, choose an existing target term, and use **Duplicate offerings**. Review the copied drafts in the target term and publish each one separately before scheduling. Courses already offered in the target are skipped.

### Demo initialization

`pnpm demo:init` seeds 20 accounts, 13 student profiles, 75 courses (65 workbook courses and 10 marked demo electives), five terms, nine offerings (seven current and two historical), two standard templates and a schedule/workflow state matrix. It includes two normal students: `chronos.normal-student@student.guc.edu.eg` (student ID `64-10001`, Group 1) and `chronos.normal-student-2@student.guc.edu.eg` (student ID `64-10099`, Group 2). The second student's processed schedule references the Group 2 template's MongoDB `_id` and uses distinct Group 2 slot IDs. The initializer refreshes the tagged Winter 2026 term's swap deadline to 31 January 2027 at 23:59:59 Africa/Cairo, including when that term already exists; untagged terms are not changed. Ten advising students have attended-year transcript examples, including an empty year, makeup results and selected Summer retakes. Advising wallets have two synthetic transactions each. The primary Advising Student also has a Coordinator-approved extra-hours choice for CSEN 501 and MATH 501 and upcoming installment fixtures dated 15 December 2026 and 15 March 2027; confirming it creates a one-time outstanding deferred charge. Failed/unattended course and removal fixtures exercise mandatory candidates.

Standard `pnpm demo:init` also provisions **Salma Req47 Demo**, `chronos.advising-student-11@student.guc.edu.eg` (student ID **64-10012**), assigned to `chronos.advisor@guc.edu.eg` (Dr. Nadia Hassan). `chronos.coordinator@guc.edu.eg` can also review her requests. Set `SEED_USER_PASSWORD` using the Installation instructions before initialization. Each contributor creates the account in their own database with their own local password; existing passwords are preserved. No database dump or credential is shared through Git. Salma receives the normal welcome notification and advising wallet fixtures; historical transcript examples remain scoped to the original ten advising students.

Her schedule uses current published offering revisions, six courses / 28 hours / 14 complete meetings, matched validation and release events, and the Ready for Student Review stage. Existing schedules, workflow histories, offering definitions and requests are preserved on reruns. New schedules use the existing transaction and persisted-assignment seat accounting. Invalid or full required meetings fail validation rather than forcing capacity or workflow changes.

Initialization adds two missing **Pending CSEN 501 requests** through the REQ-40 request service: a lab request with an available Group 2 alternative and a lecture request with a Group 2 clash against the CSEN 605 tutorial in unchanged fixtures. A matching request in any status is preserved rather than duplicated or reset. Samples are skipped when Salma's existing schedule is unavailable/stale, is no longer review-ready, belongs to another term, or the advising deadline is closed. The tagged Winter 2026 deadline currently ends **31 January 2027 at 23:59:59 Cairo**; initialization does not reopen advising or repair existing schedules to create requests. REQ-48 is not implemented.

To compare the samples, sign in as the assigned Advisor or Coordinator, open **Slot Change Requests** (`/slot-change-requests`), search **64-10012**, and open either CSEN 501 request. Inspect the current group, remaining seats, meeting details and clash reasons. To submit another request manually, sign in as Salma, open **Registered schedule**, select **CSEN 501 · Data Base I**, and choose **Request Change** for an assigned component. Seat counts reflect each contributor's own persisted assignments; availability is not reserved.

`pnpm demo:delete` includes Salma with the other tagged fixtures. It is an explicit cleanup command, not a repair command; do not run it against a database whose demo records should be retained. No cleanup is needed to rerun initialization.

The second advising account has 25 notifications (12 initially read, 13 unread); each other account has one welcome notice. Demo records are fictional and do not establish real university outcomes or payment flows.

Reinitialization adds missing fixtures and preserves existing passwords, academic data, schedules, workflow history, notification read state, wallet IDs and tester edits. Tagged demo names are refreshed and missing current-term references are initialized. Untagged accounts with colliding emails are skipped. `pnpm demo:delete` removes tagged fixtures and preserves unrelated records, including referenced academic records where needed. It is a cleanup command, not a normal application action; point it only at your intended local demo database. Delete/init resets the fixture set. Both commands reject production execution; `users:create` and `users:delete` are compatibility aliases.

## Contribute

Contributors can help complete deferred workflows, reproduce defects, improve accessibility/performance, or strengthen requirement-based tests and documentation. Open an issue with the requirement number, role, reproduction steps, expected/actual behavior and a sanitized screenshot or test failure. Review the [course workbook](.agent/requirements/requirements.md), [architecture](docs/architecture.md), [AGENTS.md](AGENTS.md) and relevant `.agent/skills/` workflow before changing code.

Use a small task-specific branch and pull request. In this agent-assisted workspace, creating/renaming a branch or making a commit requires explicit user authorization. Preserve meaningful contributor commits; use merge commits or pull requests, never force-push or rebase shared work. Keep `main` runnable.

Add meaningful tests for academic rules, permissions and atomic state changes. Regenerate contracts when schemas/routes change, run `pnpm check` with the test replica set, and report skipped checks or remaining limitations. Update README features, Build Status, API references, examples, screenshots, test scenarios, credits and license notices in the same change whenever affected. Do not commit secrets, real student data or local database files. The project license decision is still pending; do not treat this contribution guide as a license grant.

## Credits

- **Specification:** the GUC CSEN 704 / DMET 706 course workbook and project evaluation guidance; the [extracted workbook](.agent/requirements/requirements.md) records its source and hash.
- **Contributors:** the Kolo-3ala-Allah project team and contributors recorded in the [repository history](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/commits/main/). The current UI was developed from the team's Chronos prototypes and Stitch design exports. Those retired Sprint 1 references remain recoverable from Git history; current application screenshots are retained above.
- **README structure:** Great Learning Editorial Team, [README File — Everything You Need to Know](https://www.mygreatlearning.com/blog/readme-file/), the template supplied with the marking rubric.
- **UI/UX & redesign references (28 October 2026):** Jakob Nielsen / Nielsen Norman Group, [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), Huei-Hsin Wang & Megan Brown ([Warm Minimalism](https://www.nngroup.com/articles/warm-minimalism/)), Sarah Gibbons ([Design Systems 101](https://www.nngroup.com/articles/design-systems-101/)), Kelley Gordon ([Visual Hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)), Page Laubheimer ([Skeleton Screens 101](https://www.nngroup.com/articles/skeleton-screens/)); W3C WAI, [WCAG 2.2 Understanding](https://www.w3.org/WAI/WCAG22/understanding/) and [Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/); GOV.UK, [Headings](https://design-system.service.gov.uk/styles/headings/); and InterfaceKit, [How to Make UI Not Look AI-Generated](https://guides.interfacekit.io/make-ui-not-look-ai-generated). No external UI code or assets were copied; Georgia is a system font, not a newly bundled asset.
- **Fonts:** [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), [Google Material Symbols](https://github.com/google/material-design-icons), and [DejaVu Fonts](https://dejavu-fonts.github.io/). The app's CSS aliases the first two as Chronos Jakarta/Chronos Symbols; the fonts remain third-party assets.
- **Libraries and reference documentation:** [React](https://react.dev/), [Express](https://expressjs.com/), [MongoDB](https://www.mongodb.com/docs/manual/) and its [8.0 Linux-kernel compatibility note](https://www.mongodb.com/docs/v8.0/release-notes/8.0/), [Mongoose](https://mongoosejs.com/), [Better Auth](https://www.better-auth.com/docs), [Tailwind CSS](https://tailwindcss.com/docs), [Vite](https://vite.dev/guide/), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview), [Zod](https://zod.dev/), [Vitest](https://vitest.dev/guide/), [PDFKit](https://pdfkit.org/), [Nodemailer](https://nodemailer.com/) and [Mailpit](https://mailpit.axllent.org/). GitHub Actions runner kernel details are from [actions/runner-images](https://github.com/actions/runner-images). Exact dependencies are in the manifests/lockfile.

No specific YouTube tutorial is recorded in the current repository documentation. Contributors must add the actual URL, author and purpose for any video, article, copied/adapted snippet, image or other external source they use; this credits list is not a claim that undocumented historical sources have been audited. Never invent an attribution to fill the rubric.

## License

**Chronos has no project-wide license file or declared package license yet.** It is a private course project; dependency licenses do not license the project's own code. Contributors must agree on and add the intended project license before presenting the repository as reusable open-source software.

Third-party components retain their own licenses. The direct-package license fields and bundled-font notices were inspected on 11 October 2026; this is not a complete transitive dependency audit.

| Component                                                                                                                                                                                                                  | License / notice                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React, Express, Mongoose, Better Auth, Zod, Tailwind CSS, Vite, React Router, TanStack Query, Zustand, PDFKit, CSV/OpenAPI libraries, Vitest, Testing Library, Happy DOM, Oxfmt/Oxlint and associated listed type packages | MIT according to installed direct-package manifests. Retain their distributed notices.                                                                                           |
| Nodemailer                                                                                                                                                                                                                 | MIT-0 according to its installed manifest.                                                                                                                                       |
| TypeScript compiler packages and PDF.js (`pdfjs-dist`)                                                                                                                                                                     | Apache-2.0 according to installed manifests.                                                                                                                                     |
| MongoDB Community Server                                                                                                                                                                                                   | [Server Side Public License (SSPL)](https://www.mongodb.com/legal/licensing/server-side-public-license); distinct from Mongoose's MIT license.                                   |
| Mailpit                                                                                                                                                                                                                    | [MIT](https://github.com/axllent/mailpit/blob/develop/LICENSE).                                                                                                                  |
| Plus Jakarta Sans web fonts                                                                                                                                                                                                | [SIL Open Font License 1.1 and copyright notice](https://github.com/google/fonts/blob/main/ofl/plusjakartasans/OFL.txt).                                                         |
| Material Symbols font                                                                                                                                                                                                      | [Apache License 2.0](https://github.com/google/material-design-icons/blob/master/LICENSE).                                                                                       |
| DejaVu Sans transcript font                                                                                                                                                                                                | [Bundled font license](apps/api/assets/fonts/LICENSE), including Bitstream Vera/Arev notices and DejaVu changes; [upstream notice](https://dejavu-fonts.github.io/License.html). |

There is no Stripe integration or Stripe license to attribute in the current implementation. If Sprint 2 adds a provider, library, font or external asset, document its actual license and preserve required notices before using or redistributing it.
