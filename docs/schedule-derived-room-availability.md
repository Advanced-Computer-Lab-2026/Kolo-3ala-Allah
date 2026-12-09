# Schedule-derived room availability

Staff create a discovered room with its verified building, capacity and facilities.
Saving proceeds directly to Availability and permissions. The system displays free
periods for every weekday within 08:00–18:00 Africa/Cairo. Staff enable all free time
or select listed periods and optionally shorten them, then save once. There is no
separate review checkbox or manual opening-hours entry.

The preview unions published teaching occurrences over the current booking horizon
(at least seven days), including overlapping terms. A Saturday tutorial in C2.101
10:45–12:45 therefore leaves 08:00–10:45 and 12:45–18:00. An entirely occupied day
has no selectable periods. Fridays are included in the agreed daily default.
The preview is conservative when terms change during the horizon. All-free remains
dynamic; selected weekly permissions are retained until staff change them.

Reservations and closures are date-specific: they are subtracted during student
search and transactional booking validation. Preview periods are permissions,
not guaranteed bookings. Later teaching changes still use the existing reservation
conflict protection. Pending hall requests do not hold time; advisor eligibility
and staff hall approval remain enforced.

## Interfaces and compatibility

- GET /api/rooms/{roomId}/weekly-availability: staff-only calculated weekly preview.
- PUT /api/rooms/{roomId}/permissions: optional scheduleDerived flag selects the new
  setup behavior and validates selected hours against freshly calculated periods.
- Existing review and permission API behavior remains available for compatibility.
  The new staff UI uses the combined permission operation.
- No automatic database migration. Existing room permissions remain intact until
  staff explicitly save the new setup. That operation updates the physical window
  to daily 08:00–18:00 and protects confirmed reservations transactionally.

## Changed files

| File                                                            | Reason                                                                |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| apps/api/src/domains/rooms/weekly-availability.ts               | Subtract weekly teaching intervals from the default day.              |
| apps/api/src/domains/rooms/availability-service.ts              | Calculate the preview from date-aware public teaching occupancy.      |
| apps/api/src/domains/rooms/contract.ts                          | Declare preview and combined activation contract.                     |
| apps/api/src/domains/rooms/routes.ts                            | Expose the preview through staff authorization.                       |
| apps/api/src/domains/rooms/service.ts                           | Validate and activate permissions within the catalogue transaction.   |
| apps/web/src/shared/api/staff-rooms.ts                          | Provide typed preview access.                                         |
| apps/web/src/pages/rooms/RoomManagementPage.tsx                 | Continue saved room details directly into permission selection.       |
| apps/web/src/pages/rooms/components/RoomEditorDialog.tsx        | Replace manual hours with the daily default.                          |
| apps/web/src/pages/rooms/components/ReviewRoomDialog.tsx        | Display free days and selectable periods without review confirmation. |
| apps/api/src/domains/rooms/weekly-availability.test.ts          | New tests for subtraction, overlap and occupied days.                 |
| apps/api/src/domains/rooms/schedule-derived.integration.test.ts | New transaction tests for activation and rejected invalid periods.    |
| apps/web/src/pages/rooms/schedule-derived.test.tsx              | New interaction test for preview and direct activation.               |
| docs/schedule-derived-room-availability.md                      | Record workflow, database effects and verification.                   |

## Verification

Followed test-project and sync-api-contract. Generated API artifacts using pnpm
api:generate via typecheck; no generated artifacts were edited manually.
The initial baseline passed 662 web tests but did not finish the backend run.
Focused backend run: 30 tests passed, including existing reservation concurrency,
timetable conflict and weekly-permission tests. New UI workflow test: passed.

The initial combined pnpm check reached the tests after formatting, lint and type
checks, then failed on three legacy UI tests expecting removed manual-hours/review
controls. With explicit user authorization, those tests now exercise both staff
roles creating a discovered room and enabling calculated free time, plus selected
weekly permissions that require a free period and allow shortening it. The shared
test fixtures now provide calculated availability and the combined permission
operation. All 664 web tests pass; no tests were skipped.

Live browser/device, keyboard, reduced-motion and 200% zoom review of this new
workflow has not been performed. Existing manual review gaps remain applicable.
No application database was changed by verification; tests use disposable databases.
Root README is unchanged. No branch or commit was created.

Final standalone format and lint checks passed. Typecheck and production builds
passed. Full API rerun was attempted separately; see the final chat report for its
completion status. No live UI review is claimed.

After the authorized feature-test update, `pnpm check` passed with the cached local
MongoDB binary (`MONGOMS_SYSTEM_BINARY`) and downloads disabled. Formatting, lint,
typechecking, both test suites and both production builds completed successfully.
The weekly-availability and club endpoints are explicitly excluded from the AI
catalogue until their chatbot workflows have a reviewed role mapping.
