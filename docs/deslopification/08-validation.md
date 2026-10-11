# Stage 1 validation evidence

Date: 11 October 2026 (Africa/Cairo). Reviewed baseline commit: `9eb98553e403fe7279ca0a55c45bd28cf10e9215` on `main`. The checkout was clean before review. Runtime source, tests, configuration, branches and commits were not changed for this stage.

## Executed checks

| Command/check                             | Result                   | Evidence and limits                                                                                                                                                                                 |
| ----------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                              | Passed, exit 0           | Formatting, lint, generated OpenAPI/client types, API/web/root scripts type checking, tests, API build, web production build all completed.                                                         |
| API Vitest                                | 748 passed; 57 skipped   | 48 test files passed, 9 skipped; total 805 tests in 57 files.                                                                                                                                       |
| Web Vitest                                | 184 passed               | All 19 test files passed.                                                                                                                                                                           |
| `docker compose config --quiet`           | Passed                   | Validates Compose configuration only.                                                                                                                                                               |
| `docker compose ps --format json`         | Unavailable              | Docker Desktop Linux engine named pipe was absent. No running replica set was established.                                                                                                          |
| Malformed JSON reproduction               | Confirmed 500 response   | Existing built app, temporary loopback server, no database connection; `POST /api/courses`, body `{`, JSON content type. See APP-02 in report 07.                                                   |
| Non-ASCII transcript name reproduction    | Confirmed lossy PDF text | Called the existing built PDF generator with a synthetic four-character non-ASCII name; the output contains `(????)` and omits the original UTF-8 text. No document was saved or visually rendered. |
| Report formatting and artifact validation | Passed                   | Formatter check passed for all 12 report artifacts; every Markdown file-link target exists; all 268 inventoried source hashes remain unchanged.                                                     |

The first sandboxed `pnpm check` attempt failed before any check because Corepack could not resolve npm's registry to fetch pinned pnpm 11.21.0. The authorized retry with network access succeeded. This environmental failure is not a repository defect. The loopback reproduction likewise required an authorized retry because the sandbox initially denied the local connection.

The execution host uses Node 22.23.1, while README and CI specify Node 24. Local success therefore establishes Node 22 compatibility for the executed commands, not a fresh Node 24 validation. The repository-pinned pnpm version was used.

## Database checks not executed

`MONGODB_TEST_URI` was absent. These suites use `describe.skipIf(!process.env.MONGODB_TEST_URI)` and were skipped:

- `infrastructure/demo-system.integration.test.ts`
- `domains/notifications/repository.integration.test.ts`
- `domains/courses/import.integration.test.ts`
- `domains/offerings/mutation.integration.test.ts`
- `domains/offerings/publication.integration.test.ts`
- `domains/schedules/standard-template-creation.integration.test.ts`
- `domains/advising/req52-filters.integration.test.ts`
- `domains/advising/preferences-persistence.integration.test.ts`
- `domains/transcripts/persistence.integration.test.ts`

These are specifically important for rollback, duplicate delivery, persisted counts, optimistic concurrency, and demo cleanup. Passing mocked/unit tests cannot establish those properties. CI also omits the database URI/service; see report 05.

## Build observations

The web entry JavaScript was 564.94kB minified / 150.25kB gzip, triggering Vite's warning for a chunk over 500kB. The symbol font was 970.19kB. Both builds completed successfully. No performance timings for real page loads were measured.

## Review confidence

The domain reviewers inspected implementation, associated tests, contracts, fixtures and relevant callers. Confirmed findings generally have concrete writer/reader or request/response evidence. APP-02 was newly reproduced with a live request, and Unicode loss was reproduced through the existing PDF generator. Other proposed regressions are part of stage 2, not tests added or executed in stage 1. No live browser journey, screenshot comparison, email-server delivery, real replica-set concurrency, or seeded evaluation run was performed. Static layout evidence and fixture inspection are described as such.

## Stage 2 acceptance checks

1. Add behavior tests for each repaired academic/permission/atomicity issue, including joined assignment-to-read and template-update-to-read cases.
2. Run all MongoDB suites against a disposable local replica set using `MONGODB_TEST_URI`; require no unintended skips and confirm rollback/last-seat concurrency.
3. Regenerate the OpenAPI document and client types after contract changes using `pnpm api:generate`.
4. Run `pnpm check` under the supported Node 24 setup and validate Compose configuration.
5. Exercise all five roles through implemented Sprint 1 journeys, including repeated meetings, coordinator management, staff preferences, responsive navigation, transcript download and failure recovery.
6. Verify workbook evaluation fixtures without deleting unrelated data; review the fixture cleanup assertions before running seed/delete operations.
