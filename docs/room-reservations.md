# Room availability and reservation

## Status and references

This is an approved Sprint 3 extra-feature specification, separate from the
[course workbook requirements](../.agent/requirements/requirements.md). Steps 1
through 8 are implemented: specification/baseline, staff room catalogue, booking
policy, availability, student booking/cancellation, timetable protection, staff
oversight, closures, transactional notifications and the student reservation
screens, staff management screens, actionable conflict recovery and delivery
verification. See the [delivery guide](room-reservations-delivery.md) for isolated
demo setup, operational recovery, screenshots and the final verification limits.
Availability search itself does not create a booking.

Subsequent changes are tracked in [room reservation improvements](room-reservation-improvements.md):
shared facility dropdowns and staff catalogue/discovery searches are implemented;
advisor booking, automatic closure cancellation and personal booking calendars are
implemented. Staff calendars, navigation cleanup and the combined final review
are complete, with browser/device verification limits recorded in the
[Step 6 report](room-reservation-improvements.md#step-6--complete-verification-and-documentation).
Use the [five-role demonstration workflows](room-reservation-workflows.md) for
current navigation, fictional examples and expected results.

New room naming, demo hall inventory, weekly-permission automation and hall
approval work is tracked separately in [room location automation](room-location-automation.md).
Its first three stages prepare clean demo names and closed lecture-hall inventory,
then apply database label cleanup and conflict-free demo relocation together.
Calculated weekly permissions and advisor hall requests with staff approval are
also implemented. See the
[combined location/hall verification and delivery guide](room-location-delivery.md)
for current setup, fictional examples and remaining manual-review limits.

Personal pages use Saturday-first monthly calendars and Cairo dates. Reserve a
room lets users select a permitted day before searching; My reservations shows
counts for the entire displayed month and a paginated selected-day agenda.
Upcoming, History and All filters also apply to those counts. The requested
header links and My reservations refresh button are removed; sidebar navigation,
automatic refresh and error recovery remain available. See the
[Step 4 report](room-reservation-improvements.md#step-4--personal-booking-calendars).

Staff open Room reservations from Campus navigation to use a Cairo month calendar
and selected-day agenda, filtered by room, status and optional date range. Organizer
details and cancellation remain restricted to administrators/coordinators. Rooms
contains only Rooms, Closures and Booking limits navigation; Room reservations
has no management tab strip. Direct conflict-review links retain their targeted
reservation independently of calendar dates. See the
[Step 5 report](room-reservation-improvements.md#step-5--staff-calendar-and-navigation-cleanup).

Follow [contributor guidance](../AGENTS.md),
[architecture](architecture.md), [UI decisions](ui-improvements.md) and
[known follow-ups](../.agent/follow-ups/sprint2-integration.md). Use the
[testing workflow](../.agent/skills/test-project/SKILL.md) and
[API contract workflow](../.agent/skills/sync-api-contract/SKILL.md) when applicable.

## Users and permissions

| User                                      | Access in this version                                                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Active normal/advising student or advisor | Search availability, instantly book, view own reservations and cancel own future reservations.                          |
| Administrator or coordinator              | Review and manage rooms, configure policy, manage closures, view reservations and cancel future bookings with a reason. |
| Advisor                                   | Personal booking, own history and cancellation; no staff management access.                                             |

Authentication, active-account checks, authorization and booking rules belong on
the backend. Students must not see other organizers' identities or private purposes.

## Room catalogue and availability

- Store room code, building, verified capacity, facilities, weekly opening hours,
  active/bookable status and associated teaching-room labels.
- Discover existing teaching-room labels as candidates for staff review. Do not
  invent capacities, assume a complete university inventory or enable booking
  automatically. Newly created rooms remain unbookable until reviewed and enabled.
- Preserve existing offering room strings and payloads. Resolve them through
  unique trimmed, case-insensitive aliases; one alias cannot identify two rooms.
- Search by date, duration, attendance and facilities; return suitable rooms and
  available intervals within opening hours.
- Exclude published teaching occurrences, confirmed reservations and dated staff
  blocks. Evaluate weekly sessions within each term's teaching dates, including
  overlapping terms. Unpublished drafts do not reserve rooms.
- Interpret local dates, opening hours and weekly slots in `Africa/Cairo`; store
  reservation and action timestamps as UTC instants. Handle timezone transitions.
- Use half-open intervals: an activity ending at 13:00 does not conflict with one
  beginning at 13:00. Availability describes recorded occupancy, not physical presence.

## Booking lifecycle and policy

| Configurable policy           | Initial default |
| ----------------------------- | --------------- |
| Booking increments            | 30 minutes      |
| Maximum booking duration      | 2 hours         |
| Advance booking window        | 14 days         |
| Upcoming bookings per student | 3               |

- A valid booking confirms immediately, with room, organizer, purpose, attendance
  and start/end instants recorded. Search results are advisory; creation rechecks
  all rules and availability inside the transaction.
- Reject past, overnight, out-of-hours and overlapping bookings. A student cannot
  hold overlapping reservations in different rooms.
- Deduplicate repeated creation requests. Concurrent requests must not bypass room
  conflicts or student limits.
- Students can cancel their own future bookings. Staff cancellation requires a
  reason. Conditional writes prevent repeated cancellation from duplicating effects.
- Preserve reservation and cancellation history. Derive completed display status
  from the end time; no completion scheduler is needed.
- Publish booking and cancellation in-app notifications in the same transaction,
  using stable event identifiers. Failed publication rolls back the mutation.

## Teaching changes, closures and consistency

- Reject a timetable change that conflicts with confirmed reservations.
  Return actionable conflicts; staff explicitly cancel affected reservations with
  a reason, then retry. Do not cancel automatically.
- A staff closure automatically cancels overlapping future reservations and sends
  each recorded organizer the closure reason. Closure creation, cancellations and
  notifications commit together; an ongoing reservation blocks the whole operation.
  Removing a closure does not reinstate cancelled bookings. Unchanged keyed retries
  return the original closure without repeating cancellations or notifications.
- Apply protection to published offering creation/edits/publication, term teaching
  date changes, opening-hour reductions, capacity reductions and archival.
  Alias changes must not introduce previously unrecognized teaching conflicts.
- Preserve draft-only offering duplication. Revalidate room bookings when an
  offering is published rather than reserving rooms for unpublished drafts.
- Reuse the global catalogue mutation lock for coordination. Keep catalogue-before-
  term lock ordering, transactions and conditional writes. Relevant booking, room,
  offering and teaching-date writes must use compatible coordination so races
  cannot pass independent checks against stale snapshots.
- Access another domain through its public service, never its private models.
  Add a public offerings occupancy query for the rooms domain.

## Current integration findings

- `requireAuth` checks the session and `canAuthenticate`, including active status,
  recognized role and university email domain. Offering mutation routes also check
  trusted request origins. Reuse these conventions for new mutation endpoints.
- Offering slots currently store `room` as a string. There is no existing room
  catalogue. Resource-clash checks currently normalize room labels by trimming and
  lowercasing; catalogue aliases must retain compatibility.
- Offering mutations already use a transaction and touch the catalogue lock before
  the term lock. Term updates currently use an optimistic `updatedAt` condition;
  teaching-date changes need additional coordinated reservation protection in Step 4.
- Notification publication accepts the caller's transaction session and uses stable
  recipient/event keys for deduplication. Reuse it rather than publishing after commit.
- Use matching `rooms` backend/client areas and generated typed API calls. Backend
  Zod schemas and route declarations remain the OpenAPI source of truth.

## Ordered implementation checkpoints

Implement one checkpoint per prompt. Add focused checks with each change and run
`pnpm check` before presenting an implementation checkpoint as ready.

| Step | Deliverable                                                                     | Validation gate                                                                                     |
| ---- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1    | This specification, integration inspection and regression baseline.             | Validate document formatting/links and record existing check results.                               |
| 2    | Staff room catalogue, discovery and configurable policy API.                    | New permissions, aliases, discovery and configuration tests; generate API types.                    |
| 3    | Date-specific availability API and public offering occupancy service.           | Teaching boundaries, Cairo timezone transitions, adjacent intervals, overlapping terms and filters. |
| 4    | Safe booking/cancellation and offering/teaching-date conflict protection.       | Replica-set concurrency, limits, retry deduplication, timetable races and rollback tests.           |
| 5    | Staff oversight, dated blocks, guarded room changes and notifications.          | Privacy, cancellation reasons, recovery, deduplication and notification rollback tests.             |
| 6    | Student room search, booking, history and cancellation screens.                 | New interaction tests and live mobile/desktop review, including stale availability.                 |
| 7    | Staff room, policy, reservation and closure screens.                            | Discovery-to-activation, blocked edits, explicit cancellation and role restrictions.                |
| 8    | Isolated fictional demo data, complete workflow verification and delivery docs. | Full checks, end-to-end workflow, responsive and accessibility review.                              |

**CRITIKAL: Do not change any existing test files.** Do not edit, delete, rename,
skip or weaken existing tests, snapshots, fixtures or test helpers. Add separate
new test files and feature-specific fixtures. Investigate production changes when
existing tests fail; report genuine incompatibilities instead of changing tests.

Preserve the root README and unrelated user work. Branch creation/renaming,
committing and pushing require the applicable explicit authorization. After each
step, report actual files added/changed with a brief explanation, commands and
results, remaining limitations and confirmation that existing test files are unchanged.

For contract changes run `pnpm api:generate` and `pnpm typecheck`; never edit generated
contracts by hand. Preserve the approved shared UI and Tailwind conventions. Review
320 × 568, 390 × 844, 768 × 1024 and 1440 × 900, intermediate widths, 200% zoom,
keyboard navigation, dialog focus, reduced motion and repeated submissions. State
any unrun browser or accessibility checks explicitly.

## Step 1 regression baseline

Captured on 7 December 2026 before documentation changes:

- Existing branch: `feature_room_availability_and_reservation`; no branch was created.
- HEAD: `5189e8963690f724441cef3037c4a36542724c6e`.
- Tracked working tree: clean. Pre-existing untracked file:
  `scripts/create-probation-demo.ts`; preserve it unchanged.
- Protected inventory: 298 tracked files whose paths match, case-insensitively,
  `test|spec|snapshot|fixture|__snapshots__|test-support`. This deliberately broad
  inventory includes test-related configuration and helpers.
- Inventory digest: `D821664438299B2694862585FE85D47BC7D416E0EA70E2AC8D215DAB556E0202`.
  To reproduce, hash each protected file using SHA-256 (uppercase hex), sort paths
  case-sensitively with PowerShell `Sort-Object`, form `path<TAB>hash` lines joined
  with LF and no trailing newline, then SHA-256 the UTF-8 text. Compare the original
  tracked paths, excluding newly added tests. A detailed per-file manifest was also
  captured temporarily during this step; temporary files are not retained as a
  delivery artifact. Git HEAD and this digest are the durable reference.
- Initial sandboxed `pnpm check`: failed before checks started because the pinned
  pnpm version could not resolve the npm registry (DNS/network restriction).
- Outside-sandbox `pnpm check`: formatting and lint passed, API generation passed,
  and both application type checks passed. Script type checking failed in the
  pre-existing untracked `scripts/create-probation-demo.ts`: TS2353 at lines 33 and
  35, and TS2339 at lines 41 and 47, because `email` is not a field of `DemoUser`.
  The command stopped before tests and build. The unrelated script was not edited.
- Separate `pnpm build`: passed for both applications; generated API artifacts
  have no working-tree differences.
- Separate `pnpm test:all`, with `MONGOMS_SYSTEM_BINARY` pointing to the installed
  `C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe`: web passed 78 files and 569
  tests. Its output included connection-refused diagnostics for localhost:3000,
  without failing a web test. API passed 145 files and 1,754 tests; 60 files and
  380 tests were skipped under their existing conditions. Skipped tests are not
  evidence of replica-set or feature correctness; those checks remain required
  when implementing transactional room operations.
- Documentation formatting and all relative link targets passed validation.
  Rehashing all 298 protected files reproduced the initial digest exactly.

## Step 2 staff API

All endpoints below require an active administrator or coordinator. Writes also
require a trusted request origin, using the existing application configuration.
Advisors and students cannot access these staff endpoints. No existing offering
request or response shape changes.

| Method and path                   | Behavior                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/rooms`                  | Paginated room catalogue; `status=active` (default), `archived` or `all`.                                                       |
| `POST /api/rooms`                 | Create an unreviewed, unbookable room with verified metadata.                                                                   |
| `GET /api/rooms/discovery`        | Paginated unmapped teaching labels from existing offerings, including drafts. No room or offering is changed.                   |
| `GET /api/rooms/policy`           | Read saved policy or initial defaults with revision zero; reading does not create policy state.                                 |
| `PUT /api/rooms/policy`           | Replace all policy fields, supplying the current revision.                                                                      |
| `GET /api/rooms/{roomId}`         | Inspect a room, including its review state and revision.                                                                        |
| `PATCH /api/rooms/{roomId}`       | Edit metadata or archive with `active: false`, supplying the current revision. Every edit disables booking and clears review.   |
| `POST /api/rooms/{roomId}/review` | Supply the current revision to confirm metadata and enable an active room with opening hours. Records reviewer and UTC instant. |

List and discovery pagination uses `limit` (default 50, maximum 100) and `offset`
(default zero). Responses contain `items`, `total`, `limit` and `offset`.

Create a room with `code`, `building` and a verified integer `capacity` (1–10,000).
Optional `facilities`, `aliases` and `openingHours` default to empty arrays, and
`active` defaults to true. Each opening interval is `{ day, startTime, endTime }`:
Sunday is zero, Saturday is six, and local times use `HH:mm` in `Africa/Cairo`.
Intervals must stay within one day and not overlap; adjacent intervals are allowed.
Rooms without opening hours can be saved for later completion but cannot be enabled.

The canonical code is automatically included among the room's claimed aliases.
Trimmed, case-insensitive alias matching and a unique multikey database index
prevent a label from belonging to multiple rooms, even during concurrent creation.
Up to 100 distinct labels including the code can be claimed. Archived rooms retain
their identity and aliases. There is no delete endpoint.

Booking policy replacement accepts `revision`, `incrementMinutes` (5–120),
`maxDurationMinutes` (5–720), `advanceDays` (1–365) and `maxUpcomingBookings` (1–100).
Maximum duration must be a positive multiple of the increment. Defaults remain
30 minutes, 120 minutes, 14 days and 3 upcoming bookings. Room and policy revisions
advance on successful writes; stale revisions return 409 and require reloading.
Room/policy writes use catalogue-locked MongoDB transactions.

Validation or incomplete review returns 400, unauthorized/inactive sessions 401,
forbidden roles/origins 403, missing rooms 404 and alias/revision conflicts 409.
Malformed input cannot set internal alias keys, reviewer fields or booking flags.

New tests are isolated in the rooms domain: schema validation, HTTP authorization
and persistence/concurrency tests. The persistence suite starts its own disposable
MongoDB replica set and does not require `MONGODB_TEST_URI`. Set
`MONGOMS_SYSTEM_BINARY` to an installed `mongod` to avoid downloading a binary.
The final room suite has 33 new tests in four files. A focused rerun including
the unchanged existing AI registry test passed 43 tests in five files.

Step 2 verification on 7 December 2026:

- `pnpm api:generate`: passed. Both application type checks passed through
  `pnpm check` (which invokes `pnpm typecheck`).
- `pnpm check`: formatting, lint, generation and application type checks passed;
  script type checking remains blocked by the same pre-existing `DemoUser.email`
  errors recorded in Step 1. The unrelated script was not edited.
- Final `pnpm test:all` with the installed MongoDB binary: API passed 149 files
  and 1,787 tests, with 60 files/380 tests skipped under existing conditions; web
  passed 78 files and 569 tests. All four new room test files ran, including the
  disposable replica-set tests. Web localhost:3000 diagnostics remain as in the
  baseline without test failures.
- The first full run found a missing AI operation role mapping. Production metadata
  was corrected, with no changes to the existing regression test; the final full
  rerun passed.
- Final `pnpm build`: passed for both applications.
- Documentation formatting/links and `git diff --check`: passed. The 298 protected
  existing test-related files still reproduce the Step 1 digest exactly.
- No browser review was performed: this step adds no UI. Student/staff screens
  and their browser/accessibility review remain in Steps 6–8.

API declarations are registered with the existing generator. Run `pnpm api:generate`
to refresh `apps/api/openapi.json` and `apps/web/src/shared/api/schema.d.ts`; both
outputs are ignored by the existing Git configuration and are not hand-maintained.
No frontend call sites need updating in this backend-only step. The existing AI
operation catalogue maps the eight room endpoints to administrator/coordinator
roles for completeness, without assigning workbook requirement numbers. Chatbot
execution stays disabled until those workflows are explicitly reviewed.

## Step 3 student availability API

`GET /api/rooms/availability` is available to active normal and advising students.
It is registered before the staff room router, so student access to this search
does not grant access to the staff catalogue. Advisors and other staff do not have
student search access in this version. The endpoint is excluded from chatbot
discovery/execution until a chatbot workflow is reviewed.

| Query parameter   | Meaning                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `date`            | Required Cairo calendar date, `YYYY-MM-DD`, between 2000 and 2100 inclusive.                                                       |
| `durationMinutes` | Minimum usable free interval, default 30. Must respect the current booking increment and maximum duration.                         |
| `attendance`      | Required capacity, default 1.                                                                                                      |
| `facilities`      | Optional facility name; repeat the parameter to require multiple facilities. All must match, ignoring case and surrounding spaces. |
| `limit`, `offset` | Page size (default 50, maximum 100) and offset (default zero).                                                                     |

For example:
`/api/rooms/availability?date=2026-12-06&durationMinutes=60&attendance=5&facilities=Whiteboard`.

The response contains the requested date, `Africa/Cairo` timezone, duration,
pagination and public room details (`id`, `code`, `building`, `capacity`,
`facilities`). Each room has free `intervals` with `startsAt` and `endsAt` as UTC
ISO instants. Rooms without a sufficiently long interval are omitted; `total`
counts suitable rooms before pagination. Sorting is by room code and ID.

Availability requires an active, bookable, reviewed room with sufficient capacity,
the requested facilities and opening hours for that weekday. It subtracts:

- Published teaching slots from every overlapping teaching term, matching the
  catalogue's normalized aliases. Drafts, other weekdays and terms outside the
  date do not occupy rooms. No student assignment is needed for a class to count.
- Confirmed reservation intervals, ignoring cancelled reservations.
- Active dated blocks, ignoring inactive blocks.

The terms domain exposes a teaching-window query and the offerings domain exposes
`getPublishedRoomOccupancy`; the rooms domain does not read their private models.
Teaching occurrences start within the term's inclusive teaching-start/end instants,
matching existing weekly calendar recurrence semantics. An included occurrence
occupies its full session interval.

Cairo day boundaries are computed using timezone data, including 23-hour and
25-hour days. Nonexistent wall-clock minutes occupy no time. For ambiguous repeated
teaching/opening times, both real occurrences are considered. Results use UTC
instants to distinguish repeated times. Opening intervals and occupancy are merged
and subtracted with half-open bounds; gaps shorter than the requested elapsed
duration are removed. Adjacent opening intervals can accommodate one longer stay.

No organizer, private purpose, block reason, teaching identity, internal alias key
or reviewer details are returned. Availability is advisory and can become stale.
It reports occupancy for a date, including historical dates; booking-window,
past-time, personal-limit and atomic revalidation checks belong to Step 4.

Step 3 introduced reservation/block occupancy fields and read-side queries;
Step 4 extends reservations with booking and cancellation metadata/endpoints.
Step 5 adds block-management mutations and retained audit history. Existing
offering payloads and student/staff room contracts are unchanged. Regenerate
OpenAPI and client types through `pnpm api:generate`; no client call sites need
updating in this API-only step.

Step 3 baseline: HEAD `7c035c8`, initially clean working tree, 302 protected
test-related files. The digest using the Step 1 procedure is
`91E392AA03887A6567F2BF81B946DC7F8F7B5BE591279874B1E703EE52A185A8`.
All existing test files, including the Step 2 tests, must remain unchanged.
Four new test files cover Cairo transitions, interval/filter validation,
database occupancy/privacy and student HTTP access. The focused run passed 92
tests in nine files, including existing room and AI registry regressions.

Step 3 verification on 7 December 2026:

- Added 49 tests in four new files; no existing test files were changed.
- `pnpm api:generate`: passed; OpenAPI and client types include the new endpoint.
- `pnpm check`: formatting, lint, generation and both application type checks
  passed after formatting the new route. Script type checking remains blocked by
  the same pre-existing `DemoUser.email` errors in `scripts/create-probation-demo.ts`.
  The unrelated script was not edited. Tests/build were therefore run separately.
- `pnpm test:all` with the installed MongoDB binary: API passed 153 files and 1,836
  tests, with 60 files/380 tests skipped under existing conditions; web passed 78
  files and 569 tests. All new availability tests ran, including isolated database
  tests. Existing web localhost:3000 diagnostics did not fail a test.
- `pnpm build`: passed for both applications.
- Documentation formatting/links and `git diff --check`: passed. All 302 protected
  existing test-related files still reproduce the Step 3 baseline digest exactly.
- No browser review was performed: no screens changed. Browser and accessibility
  checks remain for the UI steps. Booking mutations and their atomic revalidation
  remain for Step 4; block management remains for Step 5.

## Step 4 safe bookings and timetable protection

All reservation endpoints require an active normal or advising student. Writes
also require a trusted origin. The service checks student access as well as the
HTTP middleware; the organizer always comes from the authenticated account.
Staff do not gain student booking access. These endpoints remain outside chatbot
discovery/execution until those workflows are reviewed.

| Method and path                                       | Behavior                                                                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `POST /api/rooms/reservations`                        | Create an instantly confirmed reservation; 201 for a new record or 200 for an idempotent replay.                      |
| `GET /api/rooms/reservations`                         | List own reservations only; `view=upcoming` (default), `history` or `all`, with existing `limit`/`offset` pagination. |
| `POST /api/rooms/reservations/{reservationId}/cancel` | Cancel an own future reservation; accepts an optional reason and safely repeats the original cancellation.            |

Creation requires `roomId`, UTC/offset-aware `startsAt` and `endsAt`, `purpose`
(1–500 characters), integer `attendance` and a client-generated UUID `requestKey`.
Unknown fields, including an organizer override, are rejected. The response
contains room code/building snapshots, purpose, attendance, UTC timestamps, status
and cancellation metadata. It does not expose organizer IDs, request keys/hashes
or other users' bookings. Legacy occupancy records may have null metadata; new
bookings always populate those fields. Completed display status is derived from
the end instant, without rewriting the stored confirmed status.

Booking checks execute under the existing catalogue mutation lock and MongoDB
transaction. Reads use the same session and operations within that session are
sequential. The backend rechecks:

- A future start, the same Cairo date for both endpoints, whole-minute boundaries,
  configured minute increments and maximum elapsed duration. The increment grid is
  anchored at local midnight. Absolute instants distinguish repeated DST hours.
- The advance window through the final Cairo date inclusively (today plus the
  configured number of days), rather than a fixed UTC-hour duration.
- An active, bookable, reviewed room, sufficient attendance capacity and continuous
  opening time after subtracting teaching, confirmed reservations and active blocks.
- No overlapping own reservation in any room and no excess of the configured
  upcoming/ongoing booking count. Intervals remain half-open, so adjacent stays
  are permitted. Cancelled and completed bookings do not consume that allowance.

A unique partial `(organizerId, requestKey)` index deduplicates retries without
rejecting older occupancy records that lack keys. A canonical payload hash treats
equivalent offset timestamps identically. Reusing a key with changed booking data
returns 409; retrying after cancellation returns the same cancelled record and
never creates another booking. Failed attempts roll back the record and can retry
the same key. Cancellation conditionally claims the confirmed, not-yet-started
record, retains actor/time/reason and releases occupancy and allowance atomically.
Another owner's reservation is reported as not found. Started bookings cannot be
cancelled through the student endpoint.

Offering creation, published slot changes and publication already run inside
`withOfferingMutation`. Before commit, that wrapper now validates confirmed room
reservations against the transaction's resulting teaching state. Conflicting
changes roll back, including publication flags, revisions and term teaching dates.
Real term persistence now uses the same global catalogue lock; existing injected
model adapters retain their optimistic-write contract. Lock ordering stays
catalogue before offering-term. Unpublished copies/drafts do not occupy rooms,
and existing draft-only duplication behavior is preserved.

Staff receive a 409 with affected reservation IDs, readable room codes and times
when a teaching change would conflict. Organizer identities and purposes are not
included. No automatic cancellation occurs. Student owners can explicitly cancel
future bookings now; staff cancellation/oversight arrives in Step 5. Ongoing
bookings require a different teaching room/time or waiting until the booking ends.
As an interim safeguard, all room metadata edits with ongoing/future confirmed
reservations are blocked; Step 5 will refine this into field-specific checks.

Step 4 introduced internal transaction-participant hooks; Step 5 installs durable
booking/cancellation notifications independently of these additional hooks.
Participants must use the supplied session and must not perform external side
effects before commit. Tests verify rollback even if a participant fails after
both the booking and notification have been written.

No destructive migration is required. New metadata fields are nullable for
legacy occupancy; the unique index only covers records with string request keys.
Regenerate both API artifacts after the new endpoints and optional staff conflict
response fields; neither artifact is hand-edited. No frontend call sites change
in this backend step.

Step 4 baseline: HEAD `f190814`, clean working tree, 306 protected test-related
files with digest
`401C0505051C4B08E9D230CB2F2E42836E3E779D7E913831B7CF004D2E8D9B85`
using the earlier procedure. All existing test files remain protected. Two new
test files cover real replica-set transactions/concurrency and HTTP authorization,
input validation and conflict responses. Focused verification passed 258 tests
in 13 files, including unchanged room, term, offering and AI registry tests.
Step 4 verification on 7 December 2026:

- Added 50 tests in two new files; no existing tests, snapshots, fixtures or test
  helpers were modified. The new database suite runs its own disposable replica
  set and does not depend on `MONGODB_TEST_URI`.
- `pnpm api:generate`: passed; endpoints and optional staff conflict details are
  reflected in generated API artifacts.
- `pnpm check`: formatting, lint, API generation and both application type checks
  passed. Script type checking remains blocked by the pre-existing `DemoUser.email`
  errors in `scripts/create-probation-demo.ts` at lines 33, 35, 41 and 47. That
  script was not edited; tests and builds were run separately.
- `pnpm test:all` with the installed MongoDB binary: API passed 155 files and 1,886
  tests, with 60 files/380 tests skipped under existing conditions; web passed 78
  files and 569 tests. Existing web localhost:3000 diagnostics did not fail tests.
- `pnpm build`: passed for both applications.
- Documentation formatting/links and `git diff --check`: passed. All 306 protected
  existing test-related files still match the Step 4 baseline digest exactly.
- No browser review was performed because no screens changed. Staff oversight,
  notifications and closures remain for Step 5; UI/browser review remains for
  Steps 6–8.

## Step 5 staff oversight, closures and notifications

Active administrators and coordinators can use these staff-only endpoints. Writes
require a trusted origin; service methods also enforce role/account checks. Normal
students, advising students and advisors cannot read owner details or closure
reasons through these endpoints. Student access to their own bookings is unchanged.

| Method and path                                             | Behavior                                                                                  |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /api/rooms/staff/reservations`                         | Filtered reservation oversight, including owner details and cancellation actor snapshots. |
| `POST /api/rooms/staff/reservations/{reservationId}/cancel` | Explicitly cancel a future booking with a required reason.                                |
| `GET /api/rooms/staff/blocks`                               | List closures and retained removal history.                                               |
| `POST /api/rooms/staff/blocks`                              | Create a dated closure without preempting confirmed bookings.                             |
| `POST /api/rooms/staff/blocks/{blockId}/remove`             | Remove a closure with a required reason; retain its record.                               |

Reservation filters are optional `roomId`, `organizerId`, `dateFrom`, `dateTo` and
`status=all|upcoming|ongoing|completed|cancelled` (default all), plus `limit`/`offset`.
Closure filters are optional `roomId`, `dateFrom`, `dateTo` and
`view=all|upcoming|history` (default all). Closure upcoming includes ongoing
closures. Date filters select intervals overlapping the inclusive Cairo calendar
dates, using DST-safe day boundaries. Status/completion is derived from stored
times; no expiry scheduler rewrites records. Lists use stable start-time/ID order.

Staff lists expose only necessary owner identity fields (ID, full name, email),
booking details and audit metadata. New bookings snapshot the authenticated owner
name/email; legacy rows use the public account identity lookup where available.
Missing legacy identity/attendance metadata stays null, never fabricated. Student
availability still returns no organizer, purpose, reviewer or closure-reason fields.
Request keys/hashes are never included in staff or student views.

Cancellation accepts `{ reason }` (1–500 characters). Staff can cancel only future
bookings, and must explicitly cancel each affected booking before retrying a
conflicting closure or room edit. Concurrent/repeated owner or staff cancellation
retains the first actor/time/reason and sends only one cancellation notice. Ongoing
bookings cannot be forcibly cancelled; choose a later closure or wait for the
booking to end. Legacy ownerless occupancy can be cancelled with history retained,
but there is no guessed notification recipient.

Closure creation requires `roomId`, offset-aware `startsAt`/`endsAt` and `reason`.
The room must exist and be active, and the end must be in the future. Closures can
start immediately or span multiple dates; they are not recurring. Creation uses
the shared catalogue-locked transaction, rejecting overlapping confirmed ongoing/
future bookings with a 409 containing the affected reservation IDs, room codes and
times. It also rejects overlap with another active closure; adjacent intervals are
allowed. No booking is automatically cancelled. Removal conditionally deactivates
the record and stores remover/time/reason; repeats retain the original history.
Creation/removal snapshot staff name, email and role alongside the actor ID.
Closures restrict student room bookings; they do not rewrite teaching schedules.

Room edits now check each ongoing/future booking instead of rejecting every edit:

- Archival is blocked while any confirmed booking remains affected.
- Capacity reductions are allowed only if every affected booking still fits. For
  legacy unknown attendance, reductions are blocked rather than guessing a size.
- Changed opening hours must still contain each complete booking, including Cairo
  DST transitions and adjacent opening intervals.
- Candidate aliases are checked against published teaching, rejecting newly exposed
  clashes before writing the room update.

Compatible edits retain existing bookings. The established review workflow still
pauses new bookings until the edited room is reviewed again. Completed and
cancelled bookings do not block these edits. History keeps booking room snapshots.
All related mutations use the same transaction lock, including closure-versus-
booking and archival-versus-booking races.

Booking confirmation and cancellation now enqueue in-app notices through the
existing notification publisher in the same transaction as the reservation write.
Recipients are only the reservation owner; staff receive no broadcast. Stable
event IDs are `rooms:reservation:{id}:created` and `rooms:reservation:{id}:cancelled`.
Notices include the room, Cairo times and cancellation reason when supplied, but
not the private booking purpose. Failed publication rolls back reservation changes;
later participant failures also roll back notices already queued. Request replay
and repeated cancellation do not enqueue again. Legacy ownerless rows have no
recipient; every new booking has an authenticated owner.

Notices are visible in the existing inbox. Their stored action URL remains null;
Step 6 resolves these room notices to My reservations in the client, including
previously queued notices without changing their audit events. No email
delivery, closure broadcasts or external side effects were added. Staff endpoints
remain excluded from unreviewed chatbot discovery/execution. New fields are
nullable for legacy compatibility; no destructive migration is required.

The pure interval helper moved to `intervals.ts` and is re-exported from its
previous location, preserving existing imports while sharing logic with guards.
API types must be regenerated; there are no frontend call-site changes in this step.

Step 5 baseline: HEAD `58c0259`, initially clean working tree, 308 protected
test-related files. Digest using the earlier procedure:
`6350B38D41BB7CE797FE5CC396B99520E76848C7159CE045E826E38A821EF382`.
Two new test files cover HTTP roles/origins/validation, closures, recovery,
compatible/destructive edits, alias clashes, concurrency, notification deduplication
and rollback. The focused room/AI regression run passed 188 tests in 12 files.
The final focused staff suite passed 55 tests in its two new files, including
creator/remover role snapshots and distinct UTC offsets for repeated Cairo times.

Step 5 verification on 7 December 2026:

- Added 55 tests in two new files; no existing tests, fixtures, snapshots or test
  helpers were modified. The new integration suite starts its own disposable
  replica set and does not rely on `MONGODB_TEST_URI`.
- `pnpm api:generate`: passed; generated API artifacts include staff endpoints,
  filters, owner details and closure audit fields.
- `pnpm check`: formatting, lint, generation and both application type checks
  passed. Script type checking remains blocked by pre-existing `DemoUser.email`
  errors in `scripts/create-probation-demo.ts` at lines 33, 35, 41 and 47. That
  script was not edited; tests and builds were therefore run separately.
- Final `pnpm test:all` with the installed MongoDB binary: API passed 157 files
  and 1,941 tests, with 60 files/380 tests skipped under existing conditions; web
  passed 78 files and 569 tests. All new staff tests ran. Existing web
  localhost:3000 diagnostics did not fail a test.
- `pnpm build`: passed for both applications.
- Documentation formatting/links and `git diff --check`: passed. All 308 protected
  existing test-related files still reproduce the Step 5 baseline digest exactly.
- No browser review was performed because no screens changed. The existing inbox
  can display the new notices, with reservation navigation deferred to Step 6.
  Student/staff screens and their browser/accessibility checks remain for Steps
  6–8.

## Step 6 — Student reservation screens

Both student types now have **Reserve a room** (`/rooms`) and **My reservations**
(`/rooms/reservations`) in Campus navigation and workspace search. Direct visits
by staff return to Home. Backend authorization continues to enforce access.

The search form loads current limits rather than assuming the defaults. A new
student-only `GET /api/rooms/booking-policy` returns the four configurable limits
without staff revision, actor or update metadata. It reuses the existing policy
schema/service, is mounted before the staff room catalogue router and remains
outside unreviewed chatbot operations. OpenAPI and client types are generated.

Students select a Cairo date, duration, attendance and optional facilities (one
per line). Results show room capacity, building, facilities and free intervals.
Choosing a start time opens a purpose/attendance/time confirmation dialog; search
never submits a booking. Start options use absolute instants with visible UTC
offsets, preserving distinct repeated Cairo times and excluding passed starts,
unavailable gaps and overnight bookings. Editing filters disables booking from
the old results until the new filters are applied.

Confirmation suppresses rapid duplicate submits. An unchanged retry reuses the
same UUID request key; after a lost response, purpose editing is frozen to keep
the retry payload identical. Students can retry safely or check My reservations.
An HTTP conflict refreshes availability, preserves the purpose and asks the
student to choose another time. Writes have a 20-second response timeout; a
timeout is an unknown result, never a success. Closing/reloading the dialog ends
its in-memory retry state; My reservations remains the recovery destination.
The backend still rechecks all rules in its transaction.

My reservations has paginated Upcoming, History and All views. Rows show room,
building, Cairo date/time, purpose and status, with honest fallbacks for legacy
missing fields. Only the selected future booking can be cancelled after a
confirmation; the student reason is optional. Cancelled bookings and staff
cancellation reasons remain in History. Completion is derived from end time.
Successful mutations refresh room queries and notification caches. Logout uses
the existing full query-cache clear, preventing another account inheriting data.

The workflow uses the existing Tailwind theme, shared dialogs, fields and
buttons. Pending submits retain keyboard focus using `aria-disabled` plus a
synchronous submission guard. Errors receive focus; closing restores the trigger,
and successful changes focus the results/history heading when its old row moves.
No new visual direction or external design source was introduced.

Step 6 baseline: HEAD `b2fc22b`, initially clean working tree, 310 protected
existing test-related files. Their SHA-256 manifest is
`2139A30B180394B19B925A5570CCD2D086593EDDF1F765A950F3AF0273D99F1C`.
All existing tests, fixtures, snapshots and helpers remain unchanged. Separate new
test files cover student policy permissions/privacy, actual page interactions,
retry deduplication, focus, cancellation, policy recovery, pagination, navigation
and Cairo timezone boundaries.

Actual Step 6 source changes (paths relative to the repository root):

| File                                                       | Change                                                                           |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/student-policy-contract.ts`    | Added public limits schema and OpenAPI declaration.                              |
| `apps/api/src/domains/rooms/student-policy-routes.ts`      | Added active-student policy access with audit metadata excluded.                 |
| `apps/api/src/domains/rooms/student-policy-routes.test.ts` | Added 10 permission, metadata and contract tests.                                |
| `apps/api/src/app.ts`                                      | Mounted the policy router and its injectable service.                            |
| `apps/api/src/openapi.ts`                                  | Registered the student policy contract.                                          |
| `apps/api/src/domains/ai/tools/operation-catalog.ts`       | Excluded the new endpoint from unreviewed chatbot operations.                    |
| `apps/web/src/shared/api/rooms.ts`                         | Added generated API types, typed requests, errors and mutation timeouts.         |
| `apps/web/src/pages/rooms/queries.ts`                      | Added query/mutation hooks and cache invalidation.                               |
| `apps/web/src/pages/rooms/time.ts`                         | Added Cairo date/time formatting, valid start options and live status helpers.   |
| `apps/web/src/pages/rooms/ReserveRoomPage.tsx`             | Added policy-aware search, result selection, confirmation and conflict recovery. |
| `apps/web/src/pages/rooms/MyReservationsPage.tsx`          | Added own-booking views, history and targeted cancellation.                      |
| `apps/web/src/pages/rooms/components/StudentRoomsOnly.tsx` | Added student page access and session recovery states.                           |
| `apps/web/src/pages/rooms/components/RoomResult.tsx`       | Added room intervals, configured start choices and room-specific action.         |
| `apps/web/src/pages/rooms/components/BookingDialog.tsx`    | Added purpose confirmation, guarded submits and idempotent retries.              |
| `apps/web/src/pages/rooms/components/CancelRoomDialog.tsx` | Added selected-booking cancellation, pending focus and safe failure recovery.    |
| `apps/web/src/pages/rooms/components/RoomPagination.tsx`   | Added accessible, shared result paging.                                          |
| `apps/web/src/pages/rooms/student-workflow.test.tsx`       | Added 17 interaction, access, cache and navigation scenarios.                    |
| `apps/web/src/pages/rooms/time.test.ts`                    | Added six date, DST, interval and status tests.                                  |
| `apps/web/src/app/App.tsx`                                 | Added lazy student routes.                                                       |
| `apps/web/src/app/WorkspaceLayout.tsx`                     | Added both student destinations to Campus navigation.                            |
| `apps/web/src/app/RouteMetadata.tsx`                       | Added document titles and recent-place metadata.                                 |
| `apps/web/src/app/search/feature-index.ts`                 | Added searchable room page descriptions and keywords.                            |
| `apps/web/src/shared/ui/notification-destination.ts`       | Added destinations for existing room notices.                                    |
| `apps/web/src/shared/ui/NotificationInbox.tsx`             | Used the shared notice destination resolver.                                     |
| `docs/room-reservations.md`                                | Updated status, behavior, changed files and verification evidence.               |

`apps/api/openapi.json` and `apps/web/src/shared/api/schema.d.ts` were regenerated
through the project command; they remain generated, ignored artifacts.

Final Step 6 verification on 8 December 2026:

- `pnpm api:generate`: passed; generated policy access and client declarations.
- `pnpm --filter @chronos/api exec vitest run --maxWorkers=1 src/domains/rooms/student-policy-routes.test.ts`:
  10 tests passed.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms/student-workflow.test.tsx src/pages/rooms/time.test.ts`:
  23 tests passed. All 33 new tests ran without skips.
- `pnpm check`: passed formatting, lint, contract generation, API/web/script type
  checks, regression tests and both builds. API: 1,951 passed in 158 files;
  380 tests in 60 files skipped under existing environment conditions. Web:
  592 passed in 80 files. Self-contained room integration tests used
  `MONGOMS_SYSTEM_BINARY=C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe` and
  `MONGOMS_RUNTIME_DOWNLOAD=false`; `MONGODB_TEST_URI` was not configured.
  Existing localhost:3000 diagnostics did not fail web tests. The previous
  script type-check blocker was already fixed in the user's baseline commit.
- Explicit focused TypeScript checks, `oxlint apps`, the web production build,
  documentation formatting/link validation and `git diff --check` passed.
- All 310 protected test-related files reproduced the baseline digest after
  implementation. Root `README.md` was not changed. No branches or commits were
  created. An unrelated concurrent edit to `.github/workflows/check.yml` was
  left untouched.

Browser review on 8 December 2026 used the built application and an isolated
fictional, in-memory API, not university records. Reviewed at 320 × 568,
390 × 844, 768 × 1024 and 1440 × 900, plus 1000/1024-pixel sidebar breakpoints;
native Brave also verified actual 200% zoom on search and reservation screens.
Reviewed loading, empty, error, conflict, pending, selected, success and cancelled
states, long room/purpose text, short-screen dialog scrolling, keyboard Tab
containment, close focus restoration and expanded/compact navigation. The local
server required execution outside sandbox network isolation before browsers
could reach it. No firewall or security setting was changed.

Live reduced-motion emulation, screen-reader testing, other browser engines,
physical mobile devices and the complete browser-to-real-backend workflow remain
unrun. Existing shared components provide reduced-motion styles; this is not a
claim of live reduced-motion verification. Staff management screens remain Step 7;
the complete end-to-end acceptance/demo data review remains Step 8.

## Step 7 — Staff room and reservation management

Active administrators and coordinators now have **Rooms** and **Room reservations**
in Campus navigation, with closures and booking limits reachable from the room
management navigation and workspace search. Advisors and both student types cannot
open these screens or fetch their staff data. Student destinations remain `/rooms`
and `/rooms/reservations`; the separate staff workflow uses:

| Destination                            | Route                           |
| -------------------------------------- | ------------------------------- |
| Room catalogue and discovered labels   | `/room-management`              |
| Reservation oversight and cancellation | `/room-management/reservations` |
| Dated closures and removal history     | `/room-management/closures`     |
| Booking policy configuration           | `/room-management/policy`       |

Staff can create rooms using verified details, assign discovered teaching labels
to an existing physical room, edit capacity/facilities/aliases and weekly Cairo
opening intervals, and archive rooms without deleting their historical references.
Discovery never invents capacities. Opening intervals are validated for order and
overlap in the form and again by the backend. Saving still pauses new bookings;
the separate review dialog requires explicit verification before enabling booking.
Case-insensitive duplicate label spellings are condensed only for display; the
backend remains responsible for alias uniqueness and occupancy matching.

Room selectors load additional catalogue pages so rooms beyond the first page
remain reachable. Staff reservation filters include room, status and inclusive
Cairo date range. Owner names, email and private purposes are shown only on the
protected staff page. Future cancellation requires a nonblank reason and explicit
confirmation; repeated clicks are guarded synchronously. Unknown responses never
produce a success notice, and cancellation/removal retries retain the target and
reason. Started bookings have no cancellation action.

Closures use Cairo local date/time inputs with explicit UTC-offset selection for
repeated autumn times and rejection of skipped spring times. End times must follow
start times and be in the future. Creation does not displace reservations. Removing
a future or ongoing closure requires a reason and retains creator/remover history.
Booking-limit edits use the current policy revision; explicit reload replaces
unsaved values after a stale-revision conflict. Existing bookings are retained.

Protected room edits, closures, offering creation/editing/publication and term
changes preserve structured reservation conflicts in the client. The focused error
panel lists room and Cairo times, with a target-specific reservation link opening
in a new tab. This preserves the original unsaved form. Staff review and explicitly
cancel each future booking, then return and retry the original operation. No bulk
or automatic cancellation was added. Ongoing reservations require a compatible
change or waiting until they end. General list filters are hidden while reviewing
one linked reservation, with a separate action to return to the full list.

For reliable conflict links, the existing staff reservation endpoint now accepts
an optional `reservationId` filter. It combines with the existing filters, validates
the hexadecimal identifier and preserves administrator/coordinator authorization.
It does not expose a student lookup endpoint or add an AI operation. OpenAPI and
client declarations were regenerated from the backend schema.

Step 7 baseline: HEAD `0a9786d`, clean working tree, 313 protected existing
test-related files. Their SHA-256 manifest is
`B061A94913F4E4AFDD955BD7F5A510A424285BE576BF49ABA47B2CD8C4CFEA14`.
Existing tests, snapshots, fixtures and helpers remain unchanged. Forty new tests
in four separate files cover MongoDB-backed exact lookup, permissions/privacy,
discovery/activation, alias assignment, protected archival with cancellation and
retry, cancellation reasons/deduplication, closure history, room-choice paging,
policy revision recovery, timetable conflict propagation and Cairo DST conversion.
A separate fictional feature fixture supplies the new UI tests.

Actual Step 7 source changes (paths relative to the repository root):

| File                                                              | Change                                                                              |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/staff-contract.ts`                    | Added the optional exact reservation filter.                                        |
| `apps/api/src/domains/rooms/staff-service.ts`                     | Applied the filter with the existing authorization and list predicates.             |
| `apps/api/src/domains/rooms/staff-reservation-lookup.test.ts`     | Added 13 isolated replica-set and HTTP permission/lookup tests.                     |
| `apps/web/src/shared/api/staff-rooms.ts`                          | Added generated staff types, typed requests, mutation timeouts and errors.          |
| `apps/web/src/shared/api/room-conflicts.ts`                       | Preserved and validated structured booking conflicts.                               |
| `apps/web/src/shared/ui/RoomConflictNotice.tsx`                   | Added focused, target-specific conflict recovery links without owner details.       |
| `apps/web/src/pages/rooms/staff-queries.ts`                       | Added staff queries, paginated room choices and mutation cache invalidation.        |
| `apps/web/src/pages/rooms/staff-time.ts`                          | Added Cairo wall-time resolution, weekday labels and display label deduplication.   |
| `apps/web/src/pages/rooms/RoomManagementPage.tsx`                 | Added catalogue, discovery, label assignment, review and archival workflow.         |
| `apps/web/src/pages/rooms/StaffReservationsPage.tsx`              | Added staff filters, exact linked-booking review, private details and cancellation. |
| `apps/web/src/pages/rooms/RoomClosuresPage.tsx`                   | Added closure filters, creation/removal and retained history.                       |
| `apps/web/src/pages/rooms/RoomPolicyPage.tsx`                     | Added configurable booking limits and explicit stale-data reload.                   |
| `apps/web/src/pages/rooms/components/StaffRoomsOnly.tsx`          | Added staff page access and shared room navigation.                                 |
| `apps/web/src/pages/rooms/components/StaffRoomPicker.tsx`         | Added paginated room selection with current/archived labels and error recovery.     |
| `apps/web/src/pages/rooms/components/StaffRoomError.tsx`          | Added focused operation feedback and conflict presentation.                         |
| `apps/web/src/pages/rooms/components/StaffReasonDialog.tsx`       | Added required-reason cancellation/removal confirmation and guarded retries.        |
| `apps/web/src/pages/rooms/components/RoomEditorDialog.tsx`        | Added verified room details, weekly intervals, archive state and revision reload.   |
| `apps/web/src/pages/rooms/components/ReviewRoomDialog.tsx`        | Added explicit verification before enabling bookings.                               |
| `apps/web/src/pages/rooms/components/RoomBlockDialog.tsx`         | Added dated closures with explicit Cairo DST occurrence selection.                  |
| `apps/web/src/pages/rooms/staff-room-fixtures.ts`                 | Added fictional feature-specific UI fixtures.                                       |
| `apps/web/src/pages/rooms/staff-workflows.test.tsx`               | Added 18 staff interaction, recovery, pagination and access tests.                  |
| `apps/web/src/pages/rooms/staff-time.test.ts`                     | Added three Cairo wall-time and DST conversion tests.                               |
| `apps/web/src/pages/rooms/staff-conflict-recovery.test.tsx`       | Added six offering/term propagation and safe-link tests.                            |
| `apps/web/src/app/App.tsx`                                        | Added lazy staff routes.                                                            |
| `apps/web/src/app/WorkspaceLayout.tsx`                            | Added staff Campus destinations without changing student navigation.                |
| `apps/web/src/app/RouteMetadata.tsx`                              | Added staff document titles and recent-place names.                                 |
| `apps/web/src/app/search/feature-index.ts`                        | Added role-aware staff room destinations and search descriptions.                   |
| `apps/web/src/pages/offerings/queries.ts`                         | Retained conflict details from create, edit and publication operations.             |
| `apps/web/src/pages/offerings/OfferingsPage.tsx`                  | Forwarded structured errors to the selected offering.                               |
| `apps/web/src/pages/offerings/components/CreateOfferingForm.tsx`  | Presented creation conflict recovery without discarding the form.                   |
| `apps/web/src/pages/offerings/components/OfferingDetailPanel.tsx` | Presented selected-offering conflict recovery.                                      |
| `apps/web/src/pages/terms/queries.ts`                             | Retained reservation conflicts from term mutations.                                 |
| `apps/web/src/pages/terms/TermsPage.tsx`                          | Presented conflict recovery only for the targeted term.                             |
| `docs/room-reservations.md`                                       | Recorded Step 7 behavior, file changes and verification evidence.                   |

Generated `apps/api/openapi.json` and `apps/web/src/shared/api/schema.d.ts` remain
ignored artifacts; neither was hand-edited. No dependency, README, branch or commit
change was needed.

Browser review on 8 December 2026 used the built application and an isolated
fictional API, without connecting to university data. Reviewed catalogue,
discovery, room editor/opening intervals, verification, reservations, policy,
closures and cancellation/removal dialogs at 320 × 568, 390 × 844, 768 × 1024 and
1440 × 900, plus 1000/1024-pixel sidebar breakpoints. Exercised discovery → creation
→ explicit activation; blocked archival → targeted cancellation with a reason →
retry of the preserved original form; policy saving; closure creation/removal and
history; offering-publication and term-teaching-date conflict links. Reviewed
loading, empty, validation/conflict, selected, pending, disabled and success states.
Network-failure and stale-revision recovery are additionally covered by the new
interaction tests.

Keyboard review included dialog containment, reverse-Tab access to final actions,
close focus restoration and focus on conflicts. Native Brave verified actual 200%
zoom on the catalogue and a scrollable room editor with reachable bottom actions.
DevTools confirmed `prefers-reduced-motion: reduce`, with matching global animation
and transition durations reduced to 0.01 ms; opening and closing a staff dialog
remained functional. Rendering emulation and zoom were restored afterward.
The final pass also inspected desktop room editing/verification, label assignment,
cancellation and closure forms, plus phone closure and policy forms. Review sizes
cover the combined workflow; every state was not exercised at every size.
The in-app browser and native Brave are Chromium surfaces; other browser engines,
physical devices and screen readers remain untested. The complete real-backend
browser demonstration and delivery screenshots remain Step 8. No new external
design references were used.

Final Step 7 verification on 8 December 2026:

- `pnpm api:generate`: passed after adding the staff lookup filter.
- Focused staff API/regression run: 40 tests passed in three files before the
  additional missing-booking case. All 13 new lookup tests subsequently ran in
  the complete checks.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms src/pages/offerings src/pages/terms`:
  128 tests passed in 12 files, including existing student/offering/term regressions.
- Final `pnpm check`: passed formatting, lint, generation, API/web/script type
  checks, regression tests and both builds. API: 1,964 passed in 159 files;
  380 tests in 60 files skipped under existing environment conditions. Web:
  619 passed in 83 files. All 40 new tests ran without skips.
- Disposable MongoDB tests used the installed
  `MONGOMS_SYSTEM_BINARY=C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe` with
  `MONGOMS_RUNTIME_DOWNLOAD=false`. `MONGODB_TEST_URI` was not configured.
  Existing web localhost:3000 diagnostics did not fail tests.
- Focused TypeScript checks, `oxlint apps`, web builds, documentation formatting,
  local-link validation and `git diff --check` passed.
- All 313 protected test-related files reproduced the baseline manifest exactly.
  Root `README.md` remains unchanged. No branches or commits were created.
- No core Step 7 workflow remains blocked. Step 8's real-backend end-to-end
  demonstration, delivery screenshots and final cross-device review remain.

## Exclusions

No recurring reservations, staff booking, approval queue, physical occupancy
detection, external calendar integration or destructive migration is included.
Booking rooms does not enroll students in courses or alter academic eligibility.
