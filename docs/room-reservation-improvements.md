# Room reservation improvements

This report preserves evidence from the original rollout, including its personal calendar.
See the [current workflows](room-reservation-workflows.md) for today's reservation list and navigation.

This records the approved follow-on changes to [room reservations](room-reservations.md).
Implement one numbered step per prompt, with verification and an actual changed-file
report after each step. The original eight-stage implementation is complete;
the following steps describe its subsequent improvements.

## Agreed stages

| Step | Change                                                                                                                         | State                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| 1    | Shared facility multi-selects and searchable staff catalogue/discovery                                                         | Implemented and checked    |
| 2    | Personal advisor booking with student-equivalent limits and ownership                                                          | Implemented and checked    |
| 3    | Transactional closure creation cancels overlapping future bookings and notifies organizers; ongoing bookings block the closure | Implemented and checked    |
| 4    | Main monthly calendar and daily agenda for booking and personal reservations; remove specified page buttons                    | Implemented and checked    |
| 5    | Staff reservation calendar and navigation cleanup                                                                              | Implemented and checked    |
| 6    | Updated fictional workflows and complete final verification                                                                    | Completed; limits recorded |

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

## Step 3 — Automatic closure cancellation and notifications

Administrators and coordinators can now create a closure over future reservations.
The service cancels each overlapping confirmed future booking with the staff
actor and closure reason recorded, and sends the recorded organizer an in-app
cancellation notification. This applies to both student types and advisors.
Closure creation, cancellations and notifications share the catalogue lock and
transaction: a failure rolls everything back. An overlapping ongoing booking or
existing active closure rejects the operation before any cancellation. Adjacent
bookings remain intact. Removing a closure does not reinstate cancelled bookings.
Timetable changes and protected room edits still require explicit cancellation.

The closure request accepts an optional UUID `requestKey`; legacy callers remain
compatible. The creator/key pair is unique. An unchanged retry returns the original
closure and cancellation count without repeating side effects; a different payload
with that key returns 409. Replaying a removed closure does not recreate it.
Responses include `cancelledReservationCount` (zero for legacy closures).
Legacy reservations without an organizer retain history but cannot receive a notice.

The dialog explains automatic cancellation before submission. Its success message
reports the cancellation count. After an uncertain network/server failure, fields
are preserved and disabled so the unchanged request can be retried with its original
key. Definitive client errors allow correction. The existing repeated-submit guard
remains in place.

### Files actually added or changed

| File                                                                  | Explanation                                                                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/occupancy-model.ts`                       | Closure request key/hash, cancellation count and partial unique creator/key index.                                           |
| `apps/api/src/domains/rooms/staff-contract.ts`                        | Optional deduplication key and backward-compatible cancellation count contract.                                              |
| `apps/api/src/domains/rooms/staff-service.ts`                         | Transactional cancellation/notification, ongoing-booking guard and keyed replay.                                             |
| `apps/api/src/domains/rooms/closure-cancellation.integration.test.ts` | Seven new replica-set cases for cancellation, adjacency, ongoing/closure conflicts, rollback, replay and concurrent booking. |
| `apps/api/src/domains/rooms/staff.integration.test.ts`                | Authorized replacement of superseded closure rejection/race expectations with automatic cancellation invariants.             |
| `apps/api/src/domains/rooms/delivery-workflow.integration.test.ts`    | Removes the superseded future-closure rejection assertion; retains explicit offering-conflict recovery coverage.             |
| `apps/web/src/pages/rooms/components/RoomBlockDialog.tsx`             | Cancellation warning, stable request key and unchanged retry after uncertain failure.                                        |
| `apps/web/src/pages/rooms/RoomClosuresPage.tsx`                       | Success notice includes the number of cancelled reservations.                                                                |
| `apps/web/src/pages/rooms/closure-retry.test.tsx`                     | New interaction test for warning, preserved/disabled fields and identical retry payload/key.                                 |
| `apps/web/src/pages/rooms/staff-workflows.test.tsx`                   | Authorized mock/expectation updates for future cancellation, ongoing rejection and request keys.                             |
| `docs/room-reservation-improvements.md`                               | Stage status, behavior, actual changes and verification report.                                                              |
| `docs/room-reservations.md`                                           | Current consistency rules and improvement status; original stage evidence retained.                                          |
| `docs/room-reservations-delivery.md`                                  | Current advisor access and separate automatic-closure/manual-timetable recovery demonstrations.                              |
| `docs/screenshots/rooms/closure-cancelled-history.jpg`                | Fictional student cancellation history showing the closure reason.                                                           |

OpenAPI and client types were regenerated, remain ignored artifacts and were not
hand-edited. No dependencies, branches, commits or pushes were added.

### Verification

Starting point: clean working tree at `90d329a`. The starting SHA-256 manifest
contains 323 tracked test-related files. Only the three authorized existing-test
updates listed above differ; the other 320 files, including existing fixtures,
helpers and snapshots, remain unchanged. The root README is unchanged. No tests
were disabled or weakened to bypass failures; obsolete closure expectations now
assert the approved behavior.

- `pnpm api:generate`: passed. Focused API/web `tsc --noEmit`: passed.
- `pnpm --filter @chronos/api exec vitest run --maxWorkers=1 src/domains/rooms`:
  237 passed in 17 files, including all seven new integration cases.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms`:
  60 passed in eight files, including the new uncertain-retry case.
- Final `pnpm check`: exit 0; formatting, lint, generation, type checks, regression
  tests and both builds passed. API: 1,999 passed in 163 files, with 380 existing
  environment-gated tests skipped in 60 files. Web: 629 passed in 86 files.
  Total: 2,628 passed. All eight new cases ran without skips.
- MongoDB tests used the installed 8.2 binary with runtime downloads disabled.
  `MONGODB_TEST_URI` was unset, so its gated suites were not run. Existing
  localhost:3000 connection diagnostics were non-fatal.
- Initial UI checks exposed an encoding error in the edited test files; original
  Unicode strings were restored before the final focused and full successful runs.
- Real-backend in-app browser walkthrough used disposable fictional data and
  isolated ports 4188/4189. A coordinator created a DEMO-202 closure over the
  9 December 2026, 12:00–13:00 Cairo booking. The UI reported one cancellation.
  The advising student saw Cancelled history and a cancellation notification,
  both containing “Fictional maintenance: projector replacement”. The compact
  view was captured below; review servers stopped and the temporary tab closed.
  Existing development servers were preserved.
- Documentation formatting/local links and `git diff --check`: passed.

Not rerun in this step: the complete four-viewport/intermediate-breakpoint matrix,
200% zoom, reduced-motion emulation, keyboard focus review, screen readers,
physical devices or other browser engines. Prior stage reviews are historical,
not new evidence for this change. No core Step 3 blocker remains. Calendars and
navigation/button cleanup remain in Steps 4–6.

![Fictional closure cancellation history](screenshots/rooms/closure-cancelled-history.jpg)

## Step 4 — Personal booking calendars

Normal students, advising students and advisors now use the same Saturday-first
monthly calendars. Reserve a room synchronizes calendar selection with its Cairo
date input, disables dates outside the current policy window and searches that
day using the existing duration, attendance and facility filters. Changing a date
still requires applying the search; stale results cannot be booked while filters
are unapplied. The header My reservations button is removed. The contextual
View My reservations link after a successful booking remains available.

My reservations opens on today's Cairo date. Its calendar shows reservation
counts for the displayed month under Upcoming, History or All. Selecting a date
shows a chronological daily agenda, paginated locally in groups of ten. Each
record retains its room, purpose, attendance, time, status and cancellation action
where permitted. Month/day or view changes reset paging; background removals
clamp paging to an existing page. Cancellation invalidates room queries and updates
counts/history. The page's Reserve a room link and Refresh reservations button
are removed. Sidebar navigation, 30-second refresh and error retry remain.

The existing own-reservation endpoint accepts optional inclusive Cairo calendar
dates `dateFrom` and `dateTo` (2000–2100, ordered when both supplied). Filtering
uses half-open overlap, including legacy overnight bookings on each affected day.
Ownership, view/status scope and pagination remain enforced server-side. Callers
omitting the new filters retain existing behavior. The client loads all result
pages for the displayed month before reporting counts, deduplicates IDs and fails
recoverably if pagination stops making progress. Month changes have separate cache
keys and abort obsolete requests. Private records are never requested from staff
endpoints.

Calendar controls support Today, previous/next month, arrow keys, Home/End and
Page Up/Down, with a single date in the Tab sequence and visible selected/today
states. Dates use full accessible names and counts. All date targets are at least
44 × 44 pixels. Narrow calendars use a named, keyboard-scrollable region with
scroll guidance; the page itself does not overflow. New color transitions honor
reduced-motion preferences. No new dependencies or external design sources were used.

### Files actually added or changed

| File                                                               | Explanation                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/reservation-contract.ts`               | Optional validated personal date-range filters; existing response and permissions retained.                                                                                                                               |
| `apps/api/src/domains/rooms/reservation-service.ts`                | Cairo overlap filtering combined with ownership and existing view scope.                                                                                                                                                  |
| `apps/api/src/domains/rooms/personal-calendar.integration.test.ts` | Five new cases for DST boundaries, adjacency, legacy overnight intervals, privacy, paging, view scope and date validation.                                                                                                |
| `apps/web/src/pages/rooms/month.ts`                                | Saturday-first month arithmetic, labels and Cairo reservation/day grouping.                                                                                                                                               |
| `apps/web/src/pages/rooms/components/RoomMonthCalendar.tsx`        | Reusable bounded monthly date control, counts, keyboard behavior and touch targets.                                                                                                                                       |
| `apps/web/src/pages/rooms/queries.ts`                              | Complete month loading with cancellation, pagination, deduplication and periodic refresh.                                                                                                                                 |
| `apps/web/src/pages/rooms/ReserveRoomPage.tsx`                     | Booking calendar, selected search-day heading and header button removal.                                                                                                                                                  |
| `apps/web/src/pages/rooms/MyReservationsPage.tsx`                  | Personal calendar/counts, selected-day agenda, safe local paging and specified button removals.                                                                                                                           |
| `apps/web/src/pages/rooms/personal-calendar.test.tsx`              | Eight new tests for leap/year boundaries, Cairo grouping, keyboard/bounds, all three roles, complete counts beyond 100 records, retry and calendar-driven search.                                                         |
| `apps/web/src/pages/rooms/student-workflow.test.tsx`               | Authorized adaptation: select the booking day before existing lifecycle assertions; verify month request fields and day-specific empty copy. All booking, cancellation, retry, permission and paging assertions retained. |
| `docs/room-reservations.md`                                        | Current personal calendar behavior and stage status.                                                                                                                                                                      |
| `docs/room-reservations-delivery.md`                               | Calendar-based demonstration and navigation instructions.                                                                                                                                                                 |
| `docs/room-reservation-improvements.md`                            | This implementation and verification report.                                                                                                                                                                              |
| `docs/screenshots/rooms/personal-calendar-mobile.jpg`              | Fictional monthly counts and two-booking daily agenda at 390 × 844.                                                                                                                                                       |

OpenAPI and client declarations were generated, remain ignored artifacts and were
not hand-edited. README, existing fixtures/helpers/snapshots and staff screens
remain unchanged. No branches, commits or pushes were created.

### Verification

Starting working tree was clean at `2d7167c`. The baseline recorded 325 tracked
test-related files. Only the authorized existing workflow test above changed;
the other 324 match their SHA-256 baseline. No existing tests were removed,
disabled or skipped to accommodate this feature.

- `pnpm api:generate` and `pnpm typecheck` were run. Initial type checking exposed
  a test mock-call typing error; it was corrected before the successful full check.
- `pnpm --filter @chronos/api exec vitest run --maxWorkers=1 src/domains/rooms/personal-calendar.integration.test.ts`:
  five passed, including Cairo DST start/end days and half-open midnight boundaries.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms`: final focused run
  passed 68 tests in nine files. The initial run's obsolete whole-list expectations
  were adapted to selected-day agendas while preserving their lifecycle coverage.
- Final `pnpm check`: exit 0 after touch-target/paging refinements. Formatting,
  lint, generation, API/web/script type checking, regressions and both builds passed.
  API: 2,004 passed in 164 files, with 380 existing environment-gated tests skipped
  in 60 files. Web: 637 passed in 87 files. Total: 2,641 passed. All 13 new tests ran.
- Tests used the installed MongoDB 8.2 binary with runtime downloads disabled.
  `MONGODB_TEST_URI` was unset; its gated suites were not run. Existing localhost:3000
  diagnostics were non-fatal. An initial sandbox pnpm invocation produced no output;
  the generator/checks completed using the approved runtime outside the sandbox.
- Real-backend in-app browser review used the isolated fictional demo on ports
  4188/4189. The advising student selected 9 December 2026, searched, booked DEMO-202
  at 08:00–09:00 Cairo and saw that interval removed from availability. My reservations
  counted two bookings that day. Targeted cancellation reduced Upcoming to one and
  preserved the new booking/reason in History. January navigation showed an empty
  day. Keyboard arrows moved selection, focus and agenda together. The existing
  cancellation dialog opened and dismissed with Escape; its unchanged focus-restoration
  behavior was not separately certified after the exit transition.
- Inspected the personal calendar at 320 × 568, 390 × 844, 768 × 1024 and
  1440 × 900 during review. At the final narrow layout, measured date targets were
  44 × 44, document width stayed within the viewport and overflow remained inside
  the named calendar region. At 390, the final month fit without internal overflow.
  The booking form/search and confirmation were exercised at tablet/phone sizes.
  The screenshot records fictional data. Review servers stopped, the temporary tab
  closed and the viewport override was reset; existing development servers remained.
- Documentation formatting/local links and `git diff --check`: passed.

Not run: intermediate-breakpoint sweep, actual 200% zoom, reduced-motion emulation,
screen readers, physical touch devices, Firefox/WebKit, or every state at every
viewport. Loading/error and retry behavior have automated coverage; the complete
visual state matrix remains for Step 6. No core Step 4 blocker remains. Step 5
staff calendars/navigation and Step 6 final review remain pending.

![Fictional personal booking calendar](screenshots/rooms/personal-calendar-mobile.jpg)

## Step 5 — Staff calendar and navigation cleanup

Administrators and coordinators now have a Saturday-first Cairo month calendar in
Room reservations, with counts for all records matching the applied room, status
and date-range filters. Selecting a day shows a chronological agenda, locally
paginated by ten records. Counts load the entire matching month, including pages
beyond the first hundred, before being displayed. Range filters intersect the
month; applying a range clamps selection to it and disables outside dates. Month
and day changes reset paging, and background changes clamp an obsolete page.
The existing 30-second refresh, manual staff refresh and failure retry remain.

The agenda retains organizer identity, purpose, attendance, status, cancellation
history and target-specific cancellation with a required reason. Mutation
invalidation refreshes counts and history. It uses only existing staff APIs behind
the existing role guard; students and advisors cannot fetch the staff calendar.
Direct conflict-review links still load their exact reservation with status All,
independently of the displayed month. Back to reservation calendar restores the
normal view. Invalid targets retain the existing warning and recovery filters.

Rooms management now contains only Rooms, Closures and Booking limits. Its
Reservations tab is removed. Room reservations has no management navigation strip
or redundant Reservations tab. Both destinations remain in the staff sidebar/search.
Rooms stays selected on closure/policy subpages, while Room reservations alone is
selected on its own route. Shared personal calendars and their booking rules are
unchanged; the day-grouping helper now preserves staff record types.

### Files actually added or changed

| File                                                     | Explanation                                                                                                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/pages/rooms/StaffReservationsPage.tsx`     | Staff month counts, selected-day agenda, filter/range handling, local paging, retained direct-target recovery and navigation strip removal.                                        |
| `apps/web/src/pages/rooms/staff-queries.ts`              | Complete month loading, optional target-query enablement, deduplication, progress guard and periodic refresh.                                                                      |
| `apps/web/src/pages/rooms/month.ts`                      | Generic day grouping preserves organizer/audit fields on staff records.                                                                                                            |
| `apps/web/src/pages/rooms/components/StaffRoomsOnly.tsx` | Removes Reservations from room-management navigation while retaining its role guard.                                                                                               |
| `apps/web/src/app/WorkspaceLayout.tsx`                   | Correct staff Rooms versus Room reservations active state on management subpages.                                                                                                  |
| `apps/web/src/pages/rooms/staff-calendar.test.tsx`       | Ten new interaction cases for both staff roles, 101-record month loading, day paging, filters, month changes, errors/retry, direct targets, cancellation, privacy and tab cleanup. |
| `apps/web/src/pages/rooms/staff-workflows.test.tsx`      | Two authorized added day-selection actions before existing cancellation-failure and filtering assertions; no assertions removed or weakened.                                       |
| `docs/room-reservations.md`                              | Current staff calendar and navigation behavior.                                                                                                                                    |
| `docs/room-reservations-delivery.md`                     | Staff calendar, filtering, cancellation/history and conflict-link operation.                                                                                                       |
| `docs/room-reservation-improvements.md`                  | Stage status and this implementation/verification report.                                                                                                                          |
| `docs/screenshots/rooms/staff-calendar-mobile.jpg`       | Fictional filtered calendar and retained cancellation details at 390 × 844.                                                                                                        |
| `docs/screenshots/rooms/staff-calendar-cancellation.jpg` | Fictional required-reason staff confirmation dialog at 390 × 844.                                                                                                                  |

No API contract, backend rules or dependencies changed. The full check regenerated
API artifacts normally; none were hand-edited. No branches, commits or pushes were
created. The team-owned root README is unchanged.

### Verification

Starting working tree was clean at `131b9e0`. The manifest recorded 327 tracked
test-related files. Only the authorized existing workflow file above differs;
the other 326 match their SHA-256 baseline, including existing fixtures, helpers
and snapshots. No test was removed, disabled or skipped for this feature.

- `pnpm --filter @chronos/web exec vitest run src/pages/rooms src/app/WorkspaceLayout.test.tsx`:
  91 passed in 11 files, including all ten new cases and existing shell coverage.
- Focused web `tsc --noEmit -p tsconfig.json` initially found an explicit-undefined
  optional-property error and unsupported test query options. These were corrected
  before full validation; the final full type check passed.
- `pnpm check`: exit 0. Formatting, lint, generation, API/web/script type checks,
  regression suites and both builds passed. API: 2,004 passed in 164 files, with
  380 existing environment-gated tests skipped in 60 files. Web: 647 passed in
  88 files. Total: 2,651 passed. All ten new tests ran without skips.
- MongoDB tests used the installed 8.2 binary with runtime downloads disabled.
  `MONGODB_TEST_URI` was unset, so its gated suites did not run. Existing
  localhost:3000 connection diagnostics were non-fatal.
- Real-backend in-app browser review used disposable fictional data and isolated
  ports 4188/4189. The coordinator reviewed Rooms' three remaining tabs, selected
  Room reservations and saw no management strip. Verified Rooms' active sidebar
  state on Closures and Room reservations' separate active state, plus compact
  sidebar navigation. Selecting 9 December 2026 exposed the DEMO-202 12:00–13:00
  Cairo booking with organizer and purpose. Room/status/single-day filters clamped
  the selected date and disabled outside dates. Required-reason cancellation
  retained the record with actor, time and reason in All/Cancelled. Clearing the
  range restored month navigation; January showed an honest empty agenda.
- Reviewed affected calendar/agenda views at 320 × 568, 390 × 844, 768 × 1024 and
  1440 × 900. At 320, measured date targets were 44 × 44 and page width stayed
  within the viewport; overflow stayed inside the named calendar region. Keyboard
  Arrow Right moved focus, selected date and agenda together. The cancellation
  dialog was exercised at 390. Temporary review servers stopped, the tab closed
  and viewport overrides reset. Existing development servers were preserved.
- Documentation formatting/local links and `git diff --check`: passed.

Not run: intermediate-breakpoint sweep, 200% zoom, reduced-motion emulation,
screen readers, physical touch devices, Firefox/WebKit or the complete visual-state
matrix at each viewport. Administrator behavior has automated coverage; the manual
walkthrough used a coordinator. Direct-target and failed-load recovery have
automated coverage. No core Step 5 blocker remains. The combined Step 6 review
and updated demonstration scenarios remain pending.

![Fictional staff reservation calendar](screenshots/rooms/staff-calendar-mobile.jpg)

![Fictional staff cancellation confirmation](screenshots/rooms/staff-calendar-cancellation.jpg)

## Step 6 — Complete verification and documentation

All six approved improvement stages are delivered. This final step adds combined
verification and a repeatable [five-role walkthrough](room-reservation-workflows.md).
No production implementation, API contract, dependency or demonstration fixture
needed changing. The isolated runner still creates fresh fictional accounts and
data; the guide distinguishes those room codes from discovered labels in the
team's normal database. Use its printed date and temporary password, not fixed
credentials or an assumed university inventory.

### Combined acceptance results

The new integration scenario uses real Better Auth sign-in, HTTP routes, production
domain services and a disposable MongoDB replica set. It does not inject sessions
or mock services. All five roles participate in one connected workflow:

| Role             | New combined HTTP evidence                                                                                            | New browser evidence in this step                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Administrator    | Review/enable room; facility lookup; teaching-publication conflict; closure cancellation/removal.                     | Edit DEMO-101 facilities, save, explicitly review/enable; staff calendar and organizer details.                     |
| Coordinator      | Create keyed closure over two bookings; replay without duplicate effects; staff cancellation history; remove closure. | Existing Step 5 walkthrough is historical; not repeated manually here.                                              |
| Normal student   | Book/replay; own date-filtered history; closure reason and exactly one cancellation notice; staff access denied.      | Covered through real HTTP and current regression suites; not manually repeated here.                                |
| Advising student | Book; retain adjacent seeded booking; own date-filtered history/notice; staff access denied.                          | Covered through real HTTP and current regression suites; not manually repeated here.                                |
| Advisor          | Book/replay with existing rules; own history/notice following closure; staff access denied.                           | Facility-filtered availability, confirmation, personal calendar, cancellation, updated counts and retained history. |

The scenario also verifies all of the following together: draft teaching leaves
the room available; publication over a booking returns an actionable conflict;
closures cancel only future overlapping bookings across personal roles; repeated
closure requests preserve one record and two total notices per affected booking;
private histories stay scoped; removing closures restores availability without
reinstating cancelled reservations. The full check reruns existing room permission,
policy, concurrency, ongoing-booking, rollback, privacy and interface tests unchanged.

Five new UI tests add later-page load-failure recovery and interrupted month-request
handling for personal and staff queries, plus repeated reduced-motion dialog
dismissal with trigger-focus restoration and no cancellation side effect. Partial
results must never be reported as a complete month, and obsolete month requests
must be aborted when navigation changes.

### Files actually added or changed

| File                                                                   | Explanation                                                                                                                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/improvements-workflow.integration.test.ts` | New isolated real-auth HTTP scenario joining room review, all personal roles, timetable protection, closures, deduplicated notifications, privacy, history and restored availability. |
| `apps/web/src/pages/rooms/final-verification.test.tsx`                 | Five new request interruption, partial-page recovery and reduced-motion dismissal/focus tests.                                                                                        |
| `docs/room-reservation-workflows.md`                                   | Current five-role fictional demonstration, setup reference, exact navigation, reservation examples and recovery guidance.                                                             |
| `docs/room-reservation-improvements.md`                                | Final stage status, acceptance evidence, commands, integrity audit and explicit verification limits.                                                                                  |
| `docs/room-reservations.md`                                            | Current completion status and links to final workflows/report.                                                                                                                        |
| `docs/room-reservations-delivery.md`                                   | Routes readers to current workflows and separates historical delivery evidence.                                                                                                       |
| `docs/screenshots/rooms/final-advisor-desktop.jpg`                     | Fictional advisor confirmed booking and desktop calendar.                                                                                                                             |
| `docs/screenshots/rooms/final-advisor-history-mobile.jpg`              | Fictional advisor cancellation history and calendar at 390 × 844.                                                                                                                     |

### Commands and automated checks

Starting point: clean working tree at `36304bd`. The path/SHA-256 baseline contains
328 tracked test-related files. **All 328 remain unchanged**, including existing
tests, fixtures, snapshots, helpers and testing instructions. Only the two new test
files were added. Root README is unchanged; no branches, commits or pushes were
created. Generated API artifacts were regenerated normally and not hand-edited.

- `pnpm --filter @chronos/api exec vitest run --maxWorkers=1 src/domains/rooms/improvements-workflow.integration.test.ts`:
  one combined workflow passed, including real sign-in for all five roles.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms/final-verification.test.tsx`:
  five passed.
- Final `pnpm check`: **exit 0**. Formatting, lint, API generation, API/web/script
  type checks, regression tests and both builds passed. API: **2,005 passed** in
  165 files; **380 existing environment-gated tests skipped** in 60 files. Web:
  **652 passed** in 89 files. Total: **2,657 passed**. All six new tests ran.
- Tests used the installed MongoDB 8.2 binary with runtime downloads disabled.
  `MONGODB_TEST_URI` was unset; its gated suites were not run. Existing
  localhost:3000 diagnostics were non-fatal. The runtime noted installed MongoDB
  8.2.1 versus the memory-server default 8.2.6; the configured system binary ran.
- Documentation formatting/local links and `git diff --check`: passed after the
  final report updates. The successful application check precedes these final
  documentation-only edits; no implementation or test changed afterward.

### Browser, keyboard and responsive evidence

New manual evidence used the in-app browser against production services on the
isolated fictional demo, ports 4188/4189. Automatic permission review initially
timed out starting the review servers; one retry succeeded. No unsafe-action
finding was reported. Normal development servers and their configuration were
preserved. Review servers stopped, the temporary tab closed and viewport overrides
were reset afterward.

- Administrator saved Whiteboard + Projector for DEMO-101, then explicitly reviewed
  and enabled it. Saving and enabling showed pending/disabled feedback. At
  **320 × 568**, the long room editor scrolled internally. Escape closed the
  facility picker, restored its trigger focus and preserved the parent dialog.
  Verified enabled state and facility details afterward. Staff calendar/owner
  details were reviewed at **768 × 1024**.
- Advisor searched the printed **9 December 2026** Cairo date with both required
  facilities. Only DEMO-101 matched; published teaching excluded 14:00–15:00.
  The **390 × 844** confirmation showed 11:00–12:00 correctly. Tab from its last
  action wrapped to Purpose inside the dialog. Escape closed the confirmation
  and restored Reserve DEMO-101 focus; reopening retained the entered purpose.
  Confirmation produced one booking/notice and removed its interval from options.
- My reservations showed the confirmed record, selected-day count and original
  purpose. Rapid next/previous-month changes retained the correct December day
  and booking. At **1440 × 900**, inspected the settled desktop view and captured
  the fictional calendar. At **320 × 568**, the cancellation dialog fit vertically
  (approximately y=36–532 within 568 pixels) with both actions reachable and no
  horizontal page overflow. Cancellation updated Upcoming to zero and History
  to one, retained the reason and produced a second unread notice. Captured final
  history at **390 × 844**. No error logs were reported on the final reviewed page.
- Sampled widths **639, 640, 767, 768, 1023, 1024 and 1280** on the personal calendar.
  Measured document width stayed within each viewport and selected date remained
  correct. These are intermediate layout/state measurements, not an exhaustive
  visual-state review at every width. Settled mobile/tablet/desktop screenshots
  and interaction observations above are the visual evidence.
- Reused the approved Chronos theme, components and motion conventions. No new
  external design sources or assets were introduced. All captures use fictional data.

### Verification limits

**Not certified:** actual browser 200% zoom, actual browser/OS reduced-motion mode,
screen readers, physical touch devices, Firefox/WebKit, or every loading/error/
dialog state at every viewport. The browser exposed only visibility/viewport
controls, with no media-emulation control. Its Ctrl-plus action produced no
measurable zoom change (1440 CSS pixels and device-pixel ratio about 1 before and
after), so it is not counted as a zoom test. The observed browser motion preference
was normal; reduced-motion dismissal was exercised in the automated UI harness.
No OS settings were changed to simulate these checks.

Automated coverage includes pending, empty, failed/retried, stale, duplicate-submit,
privacy and mutation-rollback cases; that does not certify visual or assistive-device
behavior universally. The complete manual five-role sequence was not repeated in
this step; the new combined HTTP scenario covers all five, and the manual review
targets administrator/advisor and the remaining keyboard/responsive gaps.

No core approved feature behavior is incomplete or blocked, so no new product
follow-up entry was needed. These browser/device limits remain explicit delivery
limits, rather than being reported as successful checks. The original stage reports
above remain historical evidence with their original scope and limitations.

![Fictional final advisor calendar](screenshots/rooms/final-advisor-desktop.jpg)

![Fictional final advisor history](screenshots/rooms/final-advisor-history-mobile.jpg)
