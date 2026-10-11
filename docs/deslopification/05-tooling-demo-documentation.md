# Stage 1 review: demo data, tooling, CI, and documentation

I reviewed the demo seed/cleanup orchestration and fixtures, root scripts and workspace configuration, CI and Compose configuration, the README and relevant operational docs, and the portable prototype screens and assets. I read `AGENTS.md`, `docs/architecture.md`, and all four sheets in `.agent/requirements/requirements.md`, including the Evaluation DB sheet. I did not run seed/delete scripts, Docker, or tests, and did not change runtime/config files. The parent task reported baseline `pnpm check` passing with 748 API and 184 web tests; 57 MongoDB integration tests were skipped across 9 files because `MONGODB_TEST_URI` was absent and the Docker Linux engine was unavailable.

## Confirmed bugs and gaps

### Evaluation DB demo students are missing their required study groups

The workbook's Evaluation DB sheet requires ten advising students to have a study group, along with student ID, name, GPA, faculty, major, academic standing, and enrollment status ([requirements.md:7553](../../.agent/requirements/requirements.md#L7553)). The initializer creates ten tagged advising identities, but [demo-profiles.ts:40](../../apps/api/src/domains/accounts/demo-profiles.ts#L40) assigns `studyGroup` only when `index === 0`. Index 0 belongs to the separate `normal-student` fixture; the advising-student indices begin at 1. Thus all ten advising profiles get `studyGroup: null` and the requested evaluation setup is incomplete. The integration test checks 11 student profiles, 10 advising identities, 5 advisors and 10 electives ([demo-system.integration.test.ts:85](../../apps/api/src/infrastructure/demo-system.integration.test.ts#L85)) but never asserts a study group.

**Minimal fix:** give each advising fixture an intentional group value from the evaluation dataset, keeping the normal student assignment separate. **Regression test:** after demo initialization, assert each of the ten tagged advising students has a non-null valid study-group value.

### Local MongoDB is published on every host interface without authentication

[compose.yaml:16](../../compose.yaml#L16) starts MongoDB with `--bind_ip_all`, and [compose.yaml:18](../../compose.yaml#L18) publishes `27017:27017`, which binds the host port on all interfaces by default. The service has no credentials or `--auth` option. Running the documented local stack can therefore expose the development database, including seeded or imported data, to other devices that can reach the host and its published port. Mailpit is explicitly restricted to loopback at `compose.yaml:7-8`, but MongoDB is not.

**Minimal fix:** bind the host mapping to `127.0.0.1:27017:27017` (or require MongoDB authentication if remote access is intended). **Regression check:** inspect `docker compose config` and verify the published host address is loopback; if remote access is not a feature, verify the port is not reachable through a non-loopback interface.

### CI reports success while skipping all MongoDB integration tests

[check.yml](../../.github/workflows/check.yml) installs dependencies, runs `pnpm check`, and validates Compose syntax, but it starts no MongoDB replica set and sets no `MONGODB_TEST_URI`. MongoDB suites use `describe.skipIf(!process.env.MONGODB_TEST_URI)`, including the full demo lifecycle suite at [demo-system.integration.test.ts:27](../../apps/api/src/infrastructure/demo-system.integration.test.ts#L27). The parent task's baseline run confirms 57 integration tests across 9 files were skipped. As configured, a green required CI check does not validate the database transactions, persistence, demo reruns, or cleanup guards those suites cover.

**Minimal fix:** start an isolated MongoDB replica set in CI and provide `MONGODB_TEST_URI` for `pnpm check`, or add a CI-only guard that fails if any Mongo integration suite is skipped. **Regression check:** CI logs should show all 57 MongoDB integration tests executed, with an explicit failure if the service or URI is missing.

## Documentation and maintenance findings

### README omits Advisors from roster access

The README describes `/roster` as a “Coordinator/Administrator student roster” at [README.md:98](../../README.md#L98). The backend allows Advisors through `canViewStudentRoster` at [policy.ts:9](../../apps/api/src/domains/accounts/policy.ts#L9), and the client also exposes the roster to Advisors at [RosterPage.tsx:31](../../apps/web/src/pages/accounts/RosterPage.tsx#L31). The page limits an Advisor's result set to advising students. Update the route description to include Advisor access and explain the advising-student scope, so the README matches the current permission boundary.

### TypeScript compiler documentation checked: no defect

An initial review inferred that the `typescript` package alias made TypeScript 6 the command-line compiler. Verification of the installed binaries disproved that inference: `node_modules/.bin/tsc.ps1` executes `../@typescript/native/bin/tsc`, the TypeScript 7 package exports `tsc`, and the TypeScript 6 compatibility package exports `tsc6`. The README correctly distinguishes the TypeScript 7 compiler from the TypeScript 6 compiler API used by the OpenAPI generator. No documentation correction is recommended for this statement.

### Prototype portability checks passed

The six prototype HTML screens use local relative links and local assets. I found no script tags, inline event handlers, external resource URLs, or unresolved local links/assets. The sign-in/recovery forms are static samples with relative `action` targets and unnamed inputs, so they do not transmit entered credentials. This conforms to the portable HTML/CSS and no-JavaScript project guidance. No prototype repair is required.

## Unverified operational risk

### Demo setup can race replica-set initialization

The README instructs developers to run `docker compose up -d` and then initialize demo data. `mongo-init` waits for a ping before calling `rs.initiate()` in [compose.yaml:30-34](../../compose.yaml#L30), but Compose only declares `depends_on: mongo` and does not expose a health check or wait for the member to become PRIMARY. The seeder later uses schedule transactions. If a user starts `pnpm demo:init` immediately while the replica is still initializing, a transaction may fail after earlier seed stages have already written data. The initializer is rerunnable, but its first invocation can leave a partial fixture set until it is rerun.

This is timing-dependent and was not reproduced here. Add a readiness health check that waits for PRIMARY and gate the initializer/documented startup on it; test by starting a fresh Compose stack and initializing immediately. Do not treat this as a confirmed runtime failure without reproducing it.

## Evaluation DB coverage matrix

The expected counts and fields below come from the Evaluation DB sheet, not from prototype examples. The integration test gives evidence for counts; the missing study group is the confirmed gap above.

| Evaluation DB requirement                                                                                        | Seed coverage       | Evidence / gap                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10 Advising Students with ID, name, GPA, MET faculty, CS/DMET major, standing, study group and enrollment status | Partial             | Ten advising identities and profiles are provisioned; `demo-system.integration.test.ts:90` checks the advising-user count. Profile fixtures set the other listed fields, but leave `studyGroup` null for every advising student (`demo-profiles.ts:34-43`). |
| All CS and DMET courses                                                                                          | Present in fixtures | `curriculum-fixtures.ts` is used by `demo-courses.ts`; full demo integration asserts 75 total catalogue courses and 10 electives (`demo-system.integration.test.ts:95-96`).                                                                                 |
| 10 existing electives                                                                                            | Present             | `demo-courses.ts` generates ten `DEMO-E01` through `DEMO-E10` elective records; the integration test asserts 10 electives.                                                                                                                                  |
| 5 existing advisors                                                                                              | Present             | `demo-fixtures.ts` defines one primary plus four additional advisors; demo integration asserts five advisor-role users.                                                                                                                                     |
| 1 existing coordinator and 1 administrator                                                                       | Present             | The primary role fixtures include one each; the complete initialization test checks all five roles are present.                                                                                                                                             |

## Test coverage gaps

- Add an Evaluation DB assertion for required profile completeness, especially `studyGroup` across all ten advising students; current tests assert counts but not that field.
- CI currently permits all MongoDB integration suites to skip without failing; the check workflow should execute them or explicitly reject a skipped count.
- No Compose smoke test verifies that a fresh replica reaches PRIMARY before demo seeding starts.
- The npm `scripts/` TypeScript files are included in `tsconfig.scripts.json` typechecking, but `pnpm lint` invokes `oxlint apps` and therefore does not lint `scripts/`. Consider including root scripts in lint scope if the project intends the top-level check to lint all authored TypeScript.
- No tests were run as part of this review. The baseline figures above were supplied by the parent task.

## Reviewed inventory

**Demo orchestration and fixtures:** `apps/api/src/infrastructure/demo-system.ts`, `demo-users.ts`, `demo-fixtures.ts`, `demo-system.integration.test.ts`; domain seed modules `apps/api/src/domains/accounts/demo-profiles.ts`, `courses/demo-courses.ts`, `terms/demo-terms.ts`, `offerings/demo-offerings.ts`, `notifications/demo-notifications.ts`, `finance/demo-wallet.ts`, `schedules/demo-schedules.ts`, and `transcripts/demo-transcripts.ts`; `apps/api/src/domains/courses/curriculum-fixtures.ts`.

**Root scripts/configuration/CI:** `scripts/create-users.ts`, `delete-users.ts`, `users.ts`, `scripts/package.json`, root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, `tsconfig.scripts.json`, `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/web/package.json`, `apps/web/tsconfig.json`, `compose.yaml`, `.github/workflows/check.yml`, `.gitignore`.

**Documentation and requirements:** `README.md`, `docs/architecture.md`, `docs/authentication.md`, `docs/notifications.md`, `docs/schedules.md`, `docs/profiles.md`, and `.agent/requirements/requirements.md` (Functional Requirements, Non-functional Requirements, MET/DMET Curriculum, and Evaluation DB sheets).

**Portable prototypes:** `.agent/prototypes/README.md`, `DESIGN.md`, `index.html`, `timetable.html`, `roster.html`, `swaps.html`, `history.html`, `catalogue.html`, shared `styles.css`, the six screen-specific `*-fonts.css` files, all files under `.agent/prototypes/assets/`, all screenshots under `.agent/prototypes/references/`, and `preview.jpg`. Local HTML/CSS asset and navigation references were checked for existence.
