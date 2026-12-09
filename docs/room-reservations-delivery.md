# Room reservation delivery and operation

This guide accompanies the [feature specification](room-reservations.md). Room
reservations are a Sprint 3 extra feature, separate from workbook requirements.
For the current complete walkthrough, use the
[five-role demonstration workflows](room-reservation-workflows.md). The original
Step 8 evidence below is historical; subsequent facilities, advisor access,
automatic closure cancellation and calendars are covered by the
[final improvements verification](room-reservation-improvements.md#step-6--complete-verification-and-documentation).
The later weekly-permission and advisor hall-approval workflows have a separate
[delivery guide with real authenticated verification](room-location-delivery.md).

## Setup

Use the existing application setup and a transaction-capable MongoDB replica set.
The normal API process and web app expose the room workflow without a separate
room worker or external integration. Existing offering room strings stay intact;
no destructive migration or university-wide room inventory is required. The API
schemas remain authoritative; `pnpm api:generate` generates client contracts.

Staff open `/room-management`, select **Discovered teaching rooms**, and either
create a room or associate the teaching label with an existing room. Supply
verified building, capacity, facilities and weekly opening hours. Discovery does
not supply verified capacities. Labels are unique after trimming and
case-insensitive comparison. Open **Availability and permissions**, inspect a date,
confirm the physical details and select all free time or selected weekly hours.
Saving edited room details closes permissions until staff confirm them again.
Archive rooms rather than deleting their historical references.

| User                             | Destinations and permissions                                                                                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Active normal/advising student   | `/rooms`: availability and instant booking; `/rooms/reservations`: own future cancellations and history.                                                                                 |
| Active administrator/coordinator | `/room-management`: catalogue/discovery; `/room-management/reservations`: private staff oversight; `/room-management/closures`: dated blocks; `/room-management/policy`: booking limits. |
| Active advisor                   | `/rooms` and `/rooms/reservations`: personal booking, history and cancellation with the same limits as students; no staff management access.                                             |

Initial policy is 30-minute increments, a maximum two-hour duration, fourteen days
ahead and three upcoming/ongoing bookings per student. Staff can configure these
limits. Reservations store UTC instants and display dates/times in `Africa/Cairo`.
Opening hours and teaching slots use Cairo wall time, including DST changes.
Availability excludes published teaching, confirmed bookings and active closures;
it does not measure physical occupancy. Search is advisory until booking commits.

## Disposable fictional demonstration

The new launcher uses the production Express app, Better Auth password sign-in,
production domain services and its own single-node MongoDB replica set. It never
loads `.env`, accepts an application database URI, or changes the normal demo
fixtures. It refuses production mode. Each run creates a fresh randomly named
`chronos_rooms_demo_*` database, temporary auth secret and random demo password.
The fixture helper refuses a non-empty database or a different database prefix.
No real university account or room information is included.

Stop any other development API on port 4000 before running this launcher. Do not
start `pnpm dev` alongside it, because that starts the normal API as well. Use the
repository's installed dependencies and an installed MongoDB binary, or allow
`mongodb-memory-server` to obtain its supported binary on first use. For example,
in PowerShell from the repository root:

```powershell
$env:MONGOMS_SYSTEM_BINARY='C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
pnpm exec tsx scripts/room-reservations-demo.ts
```

In a second terminal:

```powershell
pnpm --filter @chronos/web dev --host 127.0.0.1
```

Open `http://localhost:5173`. Use the temporary password printed by the launcher
with one of these fictional accounts:

| Role             | Email                               |
| ---------------- | ----------------------------------- |
| Administrator    | `rooms.admin@guc.edu.eg`            |
| Coordinator      | `rooms.coordinator@guc.edu.eg`      |
| Normal student   | `rooms.normal@student.guc.edu.eg`   |
| Advising student | `rooms.advising@student.guc.edu.eg` |
| Advisor          | `rooms.advisor@guc.edu.eg`          |

Use the **Cairo demonstration date printed by the launcher**, which is tomorrow
relative to startup. DEMO-101 needs review; DEMO-202 is enabled and has a fictional
advising-student booking from 12:00–13:00. DEMO-303 is an uncatalogued teaching label
available for the discovery-to-creation demonstration. All capacities and opening
hours are fictional. A draft DEMO 101 offering occupies 10:00–11:00 only after
publication; a published DEMO 202 offering already occupies DEMO-101 at
14:00–15:00. Default opening hours are 08:00–18:00 daily.

Production auth rate limits remain enabled. If signing into several accounts
quickly produces a rate-limit response, wait before retrying. Email delivery is
intentionally disabled in this isolated runner, so password-reset delivery and
background email workers are outside its demonstration scope. Stop the web app
and launcher with Ctrl+C afterward. Normal shutdown stops the replica set and
removes its temporary database. Restarting creates entirely new data and credentials.

## Demonstration and recovery

1. Sign in as staff. Discover DEMO-303 and supply a verified fictional capacity,
   or review the pre-created DEMO-101. Explicitly enable booking.
2. Sign in as either student type. Search the printed date for one hour and four
   people. DEMO-101's 10:00 start is available; its 14:00 teaching period is absent.
3. Select the printed date in the Reserve a room calendar and reserve 10:00–11:00
   with a purpose. In My reservations, select that day to see the confirmed record;
   the inbox contains its confirmation. Repeated submission/retry must not create
   another booking. Availability now excludes the reserved interval.
4. As Administrator, publish the DEMO 101 draft from Offerings. The operation
   returns a conflict and preserves the booking.
5. Follow **Review reservation (new tab)**. Review the exact booking, explicitly
   cancel it with a required reason, then return to the original tab. The original
   form remains available for retry. The student receives the cancellation reason
   and retains the cancelled record in History.
6. Before retrying the blocked change, student availability includes 10:00 again.
   If publication is retried successfully, that interval becomes unavailable.
   Unpublish the unassigned demonstration offering to restore it again.
7. To demonstrate automatic closure cancellation separately, use either staff
   account to create a DEMO-202 closure on the printed date from 12:00–13:00.
   Enter a reason, for example “Fictional maintenance: projector replacement”.
   Creation cancels the seeded future advising-student reservation and reports
   one cancellation. As that student, check History and Notifications: both retain
   the cancellation reason. Advisors receive the same treatment for their bookings.
   Removing the closure requires a reason and restores availability where no other
   occupancy exists; it does not reinstate cancelled reservations.

Personal calendars start with today's Cairo date. In My reservations, numbers on
days count the selected Upcoming/History/All view across the displayed month,
including records beyond the first API page. Select a day to view its agenda;
use previous/next month or Today to navigate. Cancellation updates the agenda
and counts; History retains the cancelled record on its original booking date.
Arrow keys move by day/week, Home/End by week edge and Page Up/Down by month.
Very narrow calendars scroll internally to retain 44-pixel date targets.
Use Campus navigation to switch personal pages. Successful booking still provides
its contextual View My reservations link; the redundant page header buttons and
My reservations refresh button have been removed. Lists refresh automatically
and offer retry on failure.

Staff use **Room reservations** in Campus navigation for reservation oversight.
Choose a day in the Saturday-first Cairo calendar to see its agenda, including
organizer, purpose, status and cancellation history. Month counts include all
matching pages. Room/status/date-range filters apply to both counts and the agenda;
applying a range moves an out-of-range selected day to its nearest boundary.
Days outside that range are disabled until filters are changed. Staff cancellation
requires a reason, notifies the organizer and refreshes the calendar. Use Cancelled
or All to review retained history. A conflict-review link opens its exact reservation
without applying the current month; **Back to reservation calendar** restores the
calendar. Rooms retains **Rooms**, **Closures** and **Booking limits**; reservations
are reached through their separate sidebar destination, without another tab strip.

The same recovery applies to conflicting offering creation/edits, term teaching
dates, room archival, reduced opening hours/capacity and alias changes that expose
teaching occupancy. These changes still require explicit cancellation first.
Closures instead cancel future overlaps automatically in the same transaction as
the closure and in-app notifications. An overlapping ongoing reservation rejects
the entire closure without cancelling any future booking. Started reservations
cannot be cancelled: choose a compatible
change or wait until they end. Never edit database records to bypass the guard.
An outdated room/policy revision requires reloading current data before retrying;
explicit reload can replace unsaved edits. A network timeout does not prove a
write failed: retry the unchanged request as offered by the interface, then
refresh the relevant list. Stable booking request keys and conditional cancellation
writes prevent duplicate effects. History and notifications remain transactional.
Closure creation also accepts an optional request key. After an uncertain network
failure, the dialog preserves the original payload and key for an unchanged retry;
review the closure list before starting a different request. Notification failure
rolls back the closure and all its cancellations. Legacy bookings without a recorded
organizer retain cancellation history but have no notification recipient.

The Step 8 verification below records the original delivery. The subsequent
[Step 3 improvements report](room-reservation-improvements.md#step-3--automatic-closure-cancellation-and-notifications)
records the new automatic-closure behavior and its checks.

## Step 8 files and verification

Starting point: clean working tree at `2ec675d`. SHA-256 of the sorted path/hash
manifest for all 318 tracked test-related files was
`97F38C6F51F07D44E267818CAC2869016F55A79C4C81396B130AE83F1C912DE6`.
This includes existing tests, fixtures, helpers and snapshots; they remain protected.

| Added or changed file                                              | Purpose                                                                                                                                                                                                                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/scripts/room-demo-data.ts`                               | Separate fictional identities/profiles, teaching records, rooms and a reservation; refuses reseeding or unrelated databases.                                                                                                |
| `apps/api/scripts/room-reservations-demo.ts`                       | Loopback-only production API with disposable replica set, temporary credentials and shutdown cleanup.                                                                                                                       |
| `scripts/room-reservations-demo.ts`                                | Root launcher, resolving API dependencies from their workspace.                                                                                                                                                             |
| `apps/api/src/domains/rooms/delivery-workflow.integration.test.ts` | Real password/session HTTP scenarios covering discovery, review, both student roles, privacy, permissions, duplicate requests, timetable/closure conflicts, notifications, explicit cancellation and restored availability. |
| `apps/web/src/pages/rooms/components/RoomResult.tsx`               | Distinguishes a future slot becoming occupied from a selected time actually passing.                                                                                                                                        |
| `apps/web/src/pages/rooms/delivery-availability.test.tsx`          | New regression cases for occupied/past selections and choosing another valid interval.                                                                                                                                      |
| `docs/room-reservations.md`                                        | Links the completed staged feature to this delivery guide.                                                                                                                                                                  |
| `docs/room-reservations-delivery.md`                               | Setup, permissions, defaults, operational recovery and verification evidence.                                                                                                                                               |
| `docs/screenshots/rooms/staff-activation-desktop.jpg`              | Staff catalogue after explicit activation at 1440 × 900.                                                                                                                                                                    |
| `docs/screenshots/rooms/student-availability-desktop.jpg`          | Recorded teaching exclusions and available intervals at 1440 × 900.                                                                                                                                                         |
| `docs/screenshots/rooms/student-confirmed-mobile.jpg`              | One confirmed student booking at 390 × 844.                                                                                                                                                                                 |
| `docs/screenshots/rooms/staff-conflict-mobile.jpg`                 | Closure conflict and recovery instructions at 390 × 844.                                                                                                                                                                    |

Captures use only fictional data on 8 December 2026. They are feature evidence,
not workbook requirement screenshots. The root README was not changed.

Review the captured [staff activation](screenshots/rooms/staff-activation-desktop.jpg),
[student availability](screenshots/rooms/student-availability-desktop.jpg),
[confirmed booking](screenshots/rooms/student-confirmed-mobile.jpg) and
[closure conflict](screenshots/rooms/staff-conflict-mobile.jpg).

Final verification on 8 December 2026:

- `pnpm --filter @chronos/api exec vitest run --maxWorkers=1 src/domains/rooms/delivery-workflow.integration.test.ts`:
  four real-auth HTTP integration scenarios passed, without skips.
- `pnpm --filter @chronos/web exec vitest run src/pages/rooms/delivery-availability.test.tsx src/pages/rooms/student-workflow.test.tsx`:
  19 tests passed, including the two new regression cases and unchanged student
  workflow tests.
- Final `pnpm check`: exit 0. Formatting, lint, generated API contracts, API/web/
  script TypeScript checks, regression suites and both builds passed. API:
  1,968 tests passed in 160 files; 380 tests in 60 files skipped under existing
  environment gates. Web: 621 tests passed in 84 files. Total: 2,589 passed.
  All six new tests ran without skips.
- The first full check also passed, before the final discovery scenarios and
  selection-message regression tests were added: 1,966 API and 619 web tests
  passed with the same 380 API skips. Focused setup attempts exposed the real
  auth sign-in throttle and an instructor clash in the new fictional data;
  the new test now respects the throttle and the discovery class has a separate
  fictional instructor. Existing tests were never changed to accommodate these.
- Tests used `MONGOMS_SYSTEM_BINARY=C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe`
  (installed 8.2.1), with `MONGOMS_RUNTIME_DOWNLOAD=false`. The binary-version
  notice did not fail checks. `MONGODB_TEST_URI` was unset; its gated suites were
  not run. Existing web localhost:3000 connection diagnostics remained non-fatal.
- `pnpm exec tsx scripts/room-reservations-demo.ts` and
  `pnpm --filter @chronos/web dev --host 127.0.0.1`: the real-backend walkthrough
  passed. A fresh final launcher run also passed real staff sign-in and returned
  DEMO-303 from discovery. After shutdown, no demo launcher process or listener
  on ports 4000/5173 remained.
- Focused `tsc` checks for the API and root scripts, `oxlint apps`, changed-file
  `oxfmt --check`, `git diff --check` and all 13 relative documentation links passed.
  Generated contracts remain ignored artifacts; they were not hand-edited.
- All 318 protected test-related files exactly reproduce the starting path/hash
  manifest above. Root `README.md` remains unchanged. HEAD remains `2ec675d`;
  no branches, commits or pushes were created. No core acceptance work is deferred.

## Browser coverage and limits

The real-backend browser walkthrough covered activation → availability → booking
→ rejected closure → targeted staff cancellation → preserved-form retry → closure
removal → restored availability, plus student cancellation, retained history and
confirmation/cancellation notifications. The corrected future-selection message
was verified in the running UI. Automated real-auth HTTP scenarios additionally
cover teaching publication rejection/rollback and successful publication after
cancellation; the browser walkthrough used the closure conflict for recovery.

Reviewed the running workflow and nested dialogs at 320 × 568, 390 × 844,
768 × 1024 and 1440 × 900, plus 1000/1024-pixel navigation breakpoints. Checked
scrollable short-screen dialog actions, no page-level horizontal overflow in
inspected views, expanded/compact navigation, keyboard Tab/Shift+Tab containment,
Escape dismissal and settled focus restoration. Rapid double submission created
one booking, and repeated cancellation retained one effect. Loading, empty,
selected, disabled, validation, conflict and success states were exercised; network
failure and stale-revision recovery remain covered by existing interaction tests.

Native Brave confirmed actual 200% zoom with reachable cancellation-dialog footer
controls. DevTools' Rendering dropdown explicitly confirmed
`prefers-reduced-motion: reduce`; the student dialog opened, dismissed and restored
focus. Emulation was restored to **No emulation**, zoom reset and temporary tabs
closed afterward. The in-app browser and Brave both use Chromium. These checks
cover the combined workflow, not every state at every size.

Not run: physical-device/touch hardware testing, screen-reader testing, Firefox or
WebKit, every viewport/state/zoom combination, external email delivery or an
external calendar integration. Tests gated by an unset `MONGODB_TEST_URI` remain
skipped as reported in the final check; the new room scenarios use their own
replica set and do not skip. No external design references were introduced. No core
room-reservation acceptance criterion is deferred to a follow-up.
