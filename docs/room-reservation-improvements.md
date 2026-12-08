# Room reservation improvements

This records the approved follow-on changes to [room reservations](room-reservations.md).
Implement one numbered step per prompt, with verification and an actual changed-file
report after each step. The original eight-stage implementation is complete;
the following steps describe its subsequent improvements.

## Agreed stages

| Step | Change                                                                                                                         | State                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| 1    | Shared facility multi-selects and searchable staff catalogue/discovery                                                         | Implemented and checked |
| 2    | Personal advisor booking with student-equivalent limits and ownership                                                          | Implemented and checked |
| 3    | Transactional closure creation cancels overlapping future bookings and notifies organizers; ongoing bookings block the closure | Pending                 |
| 4    | Main monthly calendar and daily agenda for booking and personal reservations; remove specified page buttons                    | Pending                 |
| 5    | Staff reservation calendar and navigation cleanup                                                                              | Pending                 |
| 6    | Updated fictional workflows and complete final verification                                                                    | Pending                 |

Calendars will use Cairo dates and Saturday-first months, with a selected-day
agenda as the main view. Rooms will retain Rooms/Closures/Booking limits navigation;
staff Room reservations will have no redundant tab strip. The user authorized
targeted updates to existing tests whose expectations are explicitly superseded;
unrelated tests and coverage remain protected. The root README remains team-owned.

## Step 1 behavior

Students select any combination of required facilities using the dropdown on
Reserve a room. Administrators and coordinators use the same control in room
creation/editing. The control supports multiple choices, clearing, keyboard
navigation, Escape/Done focus restoration, bounded scrolling and load-failure
recovery. Every required facility must match; selections still use string-array
payloads. Room editing still requires explicit review before booking is re-enabled.

`GET /api/rooms/facilities` returns `{ options: string[] }` to active students,
advisors, administrators and coordinators. Choices start with Whiteboard,
Projector, Computers, Wi-Fi, Power outlets, Air conditioning, Video conferencing
and Wheelchair access. Existing stored values are included and deduplicated after
trimming/case-insensitive comparison, without changing room records. The response
contains no room locations, organizer identities or private booking purposes.
The endpoint is excluded from executable AI tooling. Advisors can read facility
choices; Step 2 below adds personal booking.

Room catalogue and Discovered teaching rooms now have labelled search inputs and
a Search button instead of refresh buttons. Enter submits. Searches apply before
pagination, reset to the first page and preserve separate values between tabs.
An empty submitted search restores the complete current view. Catalogue searches
match code, building or aliases; discovery searches match unmapped teaching labels.
The existing endpoints accept optional trimmed `q` text up to 200 characters.
Matching is case-insensitive and literal, including punctuation. Status filters,
permissions, existing URLs and response shapes remain compatible.

## Files actually added or changed

| File                                                               | Explanation                                                                                                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/facilities-contract.ts`                | New authoritative facility response and OpenAPI declaration.                                                                                |
| `apps/api/src/domains/rooms/facilities-service.ts`                 | Predefined/legacy facility choices and deduplication.                                                                                       |
| `apps/api/src/domains/rooms/facilities-routes.ts`                  | Authenticated facility lookup and role boundary.                                                                                            |
| `apps/api/src/domains/rooms/facilities-search.integration.test.ts` | 18 new replica-set/HTTP cases for permissions, search, legacy compatibility, matching and AI exclusions.                                    |
| `apps/api/src/domains/rooms/contract.ts`                           | Optional catalogue/discovery search parameters.                                                                                             |
| `apps/api/src/domains/rooms/routes.ts`                             | Parses discovery search through its own query schema.                                                                                       |
| `apps/api/src/domains/rooms/service.ts`                            | Literal matching before counting/pagination; preserves response shape.                                                                      |
| `apps/api/src/app.ts`                                              | Mounts facility lookup before generic room-detail routes; provides a testable service seam.                                                 |
| `apps/api/src/openapi.ts`                                          | Registers the facility contract.                                                                                                            |
| `apps/api/src/domains/ai/tools/operation-catalog.ts`               | Excludes facility lookup from unreviewed AI workflows.                                                                                      |
| `apps/web/src/shared/api/room-facilities.ts`                       | Typed facility request with failure handling.                                                                                               |
| `apps/web/src/shared/api/staff-rooms.ts`                           | Sends optional discovery search text.                                                                                                       |
| `apps/web/src/pages/rooms/components/RoomFacilityPicker.tsx`       | Shared multi-select dropdown and query lifecycle.                                                                                           |
| `apps/web/src/pages/rooms/components/RoomEditorDialog.tsx`         | Staff facility arrays and dropdown replace manual text entry.                                                                               |
| `apps/web/src/pages/rooms/ReserveRoomPage.tsx`                     | Required-facility selections replace manual text entry.                                                                                     |
| `apps/web/src/pages/rooms/RoomManagementPage.tsx`                  | Search forms, per-tab state and paging reset replace refresh actions.                                                                       |
| `apps/web/src/pages/rooms/staff-queries.ts`                        | Search-aware discovery requests/cache keys.                                                                                                 |
| `apps/web/src/pages/rooms/facilities-search.test.tsx`              | Six new interaction cases for selection, legacy/error recovery, keyboard dismissal, staff payloads and searches.                            |
| `apps/web/src/pages/rooms/student-workflow.test.tsx`               | Authorized update: mock facility lookup and select checkboxes instead of typing into the removed textarea; retains payload/rule assertions. |
| `apps/web/src/pages/rooms/staff-workflows.test.tsx`                | Authorized update: mock the newly required facility lookup; preserves existing workflow assertions.                                         |
| `docs/room-reservation-improvements.md`                            | Approved-stage status, implementation details and verification report.                                                                      |
| `docs/room-reservations.md`                                        | Links these subsequent improvements without rewriting historical evidence.                                                                  |
| `docs/screenshots/rooms/facilities-mobile.jpg`                     | Fictional student multi-selection at 390 × 844.                                                                                             |

OpenAPI JSON and client schema types were generated, remain ignored artifacts and
were not hand-edited. No dependencies, branches, commits or pushes were added.

## Step 1 verification

Starting point: clean working tree at `101bdc2`, with 320 tracked test-related
files recorded in a path/SHA-256 manifest. Only the two authorized test updates
above differ; the remaining 318 protected files and root README are unchanged.

- `pnpm api:generate`: passed.
- Focused API Vitest run for facility/search integration, existing routes and AI
  catalogue compatibility: 33 passed in three files, including all 18 new cases.
- Focused web Vitest run for facility/search interactions and existing student/staff
  workflows: 41 passed in three files, including all six new cases.
- Final `pnpm check`: passed formatting, lint, generation, API/web/script type
  checks, all configured regression suites and both builds. API: 1,986 passed in
  161 files; 380 tests in 60 files skipped under existing environment gates. Web:
  627 passed in 85 files. Total: 2,613 passed. All 24 new cases ran without skips.
- Focused API/web `tsc --noEmit`, documentation formatting/link checks and
  `git diff --check`: passed. An initial check stopped at formatting in the new
  UI test; formatting and an unsupported test typing option were corrected before
  the final successful run.
- MongoDB tests used the installed `C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe`
  with `MONGOMS_RUNTIME_DOWNLOAD=false`. `MONGODB_TEST_URI` was not configured;
  its gated suites were not run. Existing localhost:3000 diagnostics were non-fatal.
- Real-backend browser review used a disposable fictional database and dedicated
  loopback ports 4188/4189 through ignored local review helpers. Existing local
  development servers/configuration were preserved. Review covered catalogue and
  discovery search (including Enter and empty results), staff multi-selection,
  save → Needs review → re-enable, and student all-required matching/no results.
- Reviewed affected controls at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900.
  Confirmed short-screen dialog scrolling, no horizontal page overflow in inspected
  views, checkbox keyboard selection, Tab progression and Escape closing the picker
  while preserving the parent dialog and restoring focus. Loading/error/retry and
  legacy-selection cases are also covered by new interaction tests.

Not run in this step: actual 200% zoom, reduced-motion emulation, intermediate
breakpoint sweep, every state at every viewport, screen readers, physical touch
devices, Firefox or WebKit. The new picker has no added animation. These remain
explicit review limits; previous-step checks are not counted as new evidence.
No core Step 1 function is blocked. Later approved stages remain pending.

![Fictional student facility dropdown](screenshots/rooms/facilities-mobile.jpg)

## Step 2 — Advisor booking access

Active advisors now have Reserve a room and My reservations in Campus navigation
and role-aware search. They can search, read booking policy, book, list their own
history and cancel their own future bookings. The same limits, transactions,
conflict protection and notifications apply as for students. Advisor academic
permissions remain unchanged; staff oversight remains administrator/coordinator-only.
No migration or new endpoint was required.

| File changed                                                       | Explanation                                                                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/reservation-service.ts`                | Allows advisors through the shared booking guard; retains all rules and ownership.                                                    |
| `apps/api/src/domains/rooms/reservation-routes.ts`                 | Advisor personal reservation HTTP access.                                                                                             |
| `apps/api/src/domains/rooms/availability-routes.ts`                | Advisor availability access.                                                                                                          |
| `apps/api/src/domains/rooms/student-policy-routes.ts`              | Advisor access to public booking limits.                                                                                              |
| `apps/api/src/domains/rooms/reservation-contract.ts`               | Documents advisor booking.                                                                                                            |
| `apps/api/src/domains/rooms/availability-contract.ts`              | Documents advisor availability permission.                                                                                            |
| `apps/api/src/domains/rooms/student-policy-contract.ts`            | Documents advisor policy permission.                                                                                                  |
| `apps/web/src/app/WorkspaceLayout.tsx`                             | Advisor Campus links; search derives permitted destinations from this navigation.                                                     |
| `apps/web/src/pages/rooms/components/StudentRoomsOnly.tsx`         | Admits advisors to both personal pages.                                                                                               |
| `apps/api/src/domains/rooms/advisor-booking.integration.test.ts`   | Five new cases: lifecycle/notifications, privacy, concurrent limits, duration/horizon and inactive access.                            |
| `apps/api/src/domains/rooms/availability-routes.test.ts`           | Authorized update: advisor moves from rejected to permitted roles.                                                                    |
| `apps/api/src/domains/rooms/reservation-routes.test.ts`            | Same targeted advisor HTTP-role update.                                                                                               |
| `apps/api/src/domains/rooms/student-policy-routes.test.ts`         | Same targeted policy-role update.                                                                                                     |
| `apps/api/src/domains/rooms/reservation.integration.test.ts`       | Replaces obsolete advisor denial with coordinator denial; preserves inactive checks.                                                  |
| `apps/api/src/domains/rooms/delivery-workflow.integration.test.ts` | Replaces obsolete denial and adds real-auth advisor booking/list/cancel/policy/notification coverage; staff oversight remains denied. |
| `apps/web/src/pages/rooms/student-workflow.test.tsx`               | Includes advisors in shared UI/navigation cases; retains staff denials.                                                               |
| `docs/room-reservations.md`                                        | Current permission/stage status.                                                                                                      |
| `docs/room-reservation-improvements.md`                            | This implementation report.                                                                                                           |
| `docs/screenshots/rooms/advisor-history.jpg`                       | Fictional advisor cancellation history and navigation.                                                                                |

Verification on 8 December 2026:

- Focused room API run: 229 passed in 16 files before the final real-auth advisor
  scenario; that added scenario then passed in the full run.
- Focused room UI/search run: 67 passed in nine files.
- Final `pnpm check`: exit 0, including formatting, lint, contract generation,
  type checks, tests and both builds. API: 1,992 passed and 380 existing
  environment-gated tests skipped. Web: 628 passed. Total: 2,620 passed.
  All six new API scenarios ran without skips.
- Tests used the installed MongoDB 8.2 binary with runtime downloads disabled.
  `MONGODB_TEST_URI` was unset; its gated suites were not run.
- Real-backend desktop review passed advisor sign-in, navigation, availability,
  confirmed DEMO-202 booking, notification, own reservations, cancellation and
  retained history with a second notification. Temporary review servers stopped
  and the review tab closed.
- Starting manifest contained 322 tracked test-related files. Only the six
  authorized existing-test changes listed above differ; all other 316 remain
  unchanged. README remains unchanged. No branches, commits or pushes were created.
- Documentation formatting/links and `git diff --check` passed.

No core Step 2 blocker remains. Mobile/tablet resizing, zoom, reduced motion,
screen readers, physical devices and other browser engines were not rerun for
this permission change. Steps 3–6 remain pending; calendars and closure behavior
are unchanged.
