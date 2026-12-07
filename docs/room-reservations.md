# Room availability and reservation

## Status and references

This is an approved Sprint 3 extra-feature specification, separate from the
[course workbook requirements](../.agent/requirements/requirements.md). Steps 1
and 2 are implemented: specification/baseline, staff room catalogue and booking
policy APIs. Student availability, reservations, closures and screens remain for
Steps 3–8; a room's bookable flag does not yet expose a booking workflow.

Follow [contributor guidance](../AGENTS.md),
[architecture](architecture.md), [UI decisions](ui-improvements.md) and
[known follow-ups](../.agent/follow-ups/sprint2-integration.md). Use the
[testing workflow](../.agent/skills/test-project/SKILL.md) and
[API contract workflow](../.agent/skills/sync-api-contract/SKILL.md) when applicable.

## Users and permissions

| User                              | Access in this version                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Active normal or advising student | Search availability, instantly book, view own reservations and cancel own future reservations.                          |
| Administrator or coordinator      | Review and manage rooms, configure policy, manage closures, view reservations and cancel future bookings with a reason. |
| Advisor                           | No room booking or management access.                                                                                   |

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

- Reject a timetable change or closure that conflicts with confirmed reservations.
  Return actionable conflicts; staff explicitly cancel affected reservations with
  a reason, then retry. Do not cancel automatically.
- Apply protection to published offering creation/edits/publication, term teaching
  date changes, blocks, opening-hour reductions, capacity reductions and archival.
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

## Exclusions

No recurring reservations, staff booking, approval queue, physical occupancy
detection, external calendar integration or destructive migration is included.
Booking rooms does not enroll students in courses or alter academic eligibility.
