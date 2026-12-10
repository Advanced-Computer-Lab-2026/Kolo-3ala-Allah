# Room locations and hall reservations: delivery guide

This guide covers the follow-on [location automation and hall approval work](room-location-automation.md).
The [ordinary room workflows](room-reservation-workflows.md) remain available.
Availability reflects recorded teaching, bookings and closures; it does not detect
physical occupancy. Assigned student club heads can request lecture halls through
the approval queue; club meeting requests must be approved by an administrator or
coordinator.

## Repeatable, isolated verification

From the repository root, with the installed dependencies and a MongoDB binary:

```powershell
$env:MONGOMS_SYSTEM_BINARY='C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
pnpm exec tsx scripts/verify-room-workflows.ts
```

Substitute an installed binary path when necessary. The runner creates a uniquely
named disposable replica-set database, starts the real API at `127.0.0.1:4180`,
authenticates fictional accounts and exercises the production HTTP routes. It never
reads `MONGODB_URI` or loads the application's `.env`. Outgoing email is disabled;
in-app notifications remain within the fictional database. The API, connection and
replica set stop in `finally`, including on assertion failure. Free port 4180 first.

For interactive review, run the same command with `--serve`, then in another terminal:

```powershell
pnpm --filter @chronos/web exec vite --config .temp/room-verification.config.mts --host 127.0.0.1
```

Open `http://127.0.0.1:4185/login`; port 4185 must be free. The temporary Vite
configuration proxies only to the disposable API. Use password
`ChronosVerifyOnly123!` for the fictional verification accounts listed below; it is
not a credential for the team's application database. Stop both processes with
Ctrl+C when finished. Never use this runner to modify an application database.
`.temp/room-verification.json` records the actual Cairo date, fixture IDs and checks;
do not assume those records exist after the runner stops. Restarting resets them.

| Account                              | Role                                         |
| ------------------------------------ | -------------------------------------------- |
| `verify.admin@guc.edu.eg`            | Administrator                                |
| `verify.coordinator@guc.edu.eg`      | Coordinator                                  |
| `verify.advisor@guc.edu.eg`          | Advisor                                      |
| `verify.peer@guc.edu.eg`             | Second advisor for ownership/conflict checks |
| `verify.normal@student.guc.edu.eg`   | Normal student                               |
| `verify.advising@student.guc.edu.eg` | Advising student                             |
| `verify.clubhead@student.guc.edu.eg` | Normal student assigned as club head         |

Except for the club-head eligibility profile, these accounts supply booking
identities rather than full academic profiles. Unrelated
student-profile screens may show missing-profile feedback; they are not part of
the reservation verification. Respect the sign-in rate limit when changing accounts.

## Workflow for each user

Use the **next Cairo date recorded by the runner**. Captures below used 10 December
2026, but this is not a permanent booking date. All purposes/reasons are fictional.

1. **Administrator:** open Rooms in the left Campus navigation. For Verify H1,
   open Availability and permissions and inspect the selected date. Physical hours
   are 08:00–18:00; published teaching occupies 10:00–11:00. Review the details in
   this same dialog and allow all free time or selected weekly hours. For example,
   allowing only 14:00–18:00 excludes morning requests without moving teaching or
   cancelling existing reservations. Administrators can also decide hall requests
   from Hall requests and oversee confirmed bookings in Room reservations.
2. **Coordinator:** open Hall requests and inspect a pending Verify H1 request.
   Approval at 15:00–15:30 creates a confirmed booking only after fresh checks.
   Rejecting requires a reason. The generated example also includes a competing
   request that could not be approved after the first booking. Room reservations
   shows confirmed bookings; a request still pending is not a booking. Rooms →
   Closures can close a future interval and cancel its affected future bookings
   atomically, with the closure reason included in organizer notifications.
3. **Advisor:** open Reserve a room, then Hall requests → Request a hall. Select
   the fixture date, 30 minutes, five people and Projector/Whiteboard. Choose
   Verify H1 at 16:00 with purpose Fictional verification workshop. Submission
   produces Pending approval, not a reservation. My hall requests supports
   withdrawal before the start; after approval, use My reservations for cancellation
   and history. Advisors can reserve Verify C1.101 instantly through Reserve a room.
4. **Normal student:** open Reserve a room through Campus navigation, select the
   fixture date and reserve Verify C1.101 at 16:00–16:30 for a fictional project
   meeting. This is an instant confirmed ordinary-room booking. Open My
   reservations, select that date and cancel the action identifying 16:00. The
   existing fixture booking at 14:00 remains intact. Halls do not appear in search;
   visiting the hall page redirects to Home and its API rejects students without
   a club-head assignment.
5. **Advising student:** use the same ordinary-room calendar/search/history as the
   normal student. For a separate free slot, book Verify C1.101 at 12:00–12:30 and
   cancel it from My reservations. Other students cannot cancel it or see its private
   details. Searching again restores the released interval. This does not enroll
   the student in a course. An advising student needs a club-head assignment to
   request halls.
6. **Club head:** use `verify.clubhead@student.guc.edu.eg`. The runner creates and
   assigns Verification Robotics Club through the administrator API. Both search
   pages update availability automatically when valid selections change. Reserve
   an ordinary room with explicit confirmation, or submit a hall request and have
   the coordinator approve it. Pending hall requests and confirmed bookings share
   the configured upcoming-booking limit. The runner checks a one-booking limit,
   cancellation release, duration/increment/capacity enforcement and closure removal,
   then restores the default policy before interactive use.

The runner performs its checks before interactive use, so it has already created
and cancelled some records. Inspect current status rather than expecting an empty
history. Only `--serve` adds the extra pending request used in the browser walkthrough.
Normal limits remain 30-minute increments, two hours, fourteen days ahead and three
upcoming/ongoing bookings including future pending hall requests; staff can configure them.

## Recovery and privacy

- Availability is advisory. An occupied interval, changed permission, inactive
  advisor or exceeded limit can reject submission/approval; refresh and choose a
  currently compatible option. Pending requests do not hold the hall.
- A stale revision requires reloading the request or room before deciding/saving.
  An uncertain response should retry the unchanged action using its retained key;
  do not create a fresh request merely because a response was lost.
- A conflicting teaching mutation rolls back. Staff explicitly cancel affected
  confirmed bookings before retrying timetable changes. A dated closure instead
  cancels eligible future bookings and notifies organizers in the same transaction.
  It does not revoke the historical hall approval or reinstate cancelled bookings
  when the closure is removed.
- Approval/rejection/withdrawal history is retained. Expiration is derived from the
  start instant; no expiration job is required. A cancelled hall booking may still
  have an Approved request in history: the linked reservation has the current status.
- Queue organizer details are restricted to authorized staff. Advisors see their
  own requests only. Cross-owner ordinary cancellation returns 404, avoiding record
  disclosure; student access to staff/hall APIs is rejected.
- Real installation metadata is supplied by staff. Teaching labels do not supply
  verified room capacity, facilities or opening hours. The earlier demo migration
  and its fictional H1–H4 records are separate from this disposable verification.

## Browser evidence and limits

### 10 December 2026 functional regression

The expanded disposable runner passed 12 authenticated HTTP workflow groups;
the complete room/club backend suite passed 302 tests in 30 files, and the room/hall
UI suite passed 93 tests in 13 files. The final `pnpm check` also passed formatting,
lint, API generation, type checks, 666 web tests, 2,087 API tests (387 existing
skips), and both production builds. Browser checks used the real UI and isolated
API without mocked responses.

- Both search pages updated date, duration, attendance and facility results without
  Find buttons, including empty results and recovery when a facility was deselected.
- A club-head student confirmed an ordinary-room reservation. Its occupied hour
  disappeared from available starts immediately. A hall request overlapping that
  student's reservation was rejected; choosing another time preserved the purpose
  and succeeded. The coordinator approved the request through its notification
  target, creating the confirmed hall reservation.
- A coordinator-created dated closure cancelled exactly one overlapping future
  hall reservation. The staff record retained its cancellation reason and actor.
- A reason was required to remove a closure; its Removed record retained the actor
  and reason in closure history.
- Saving a one-booking limit in the coordinator UI caused the student's second
  booking to be rejected. Cancelling the existing booking released that limit,
  permitting a new confirmed booking. Both cancellations and reasons remained in
  personal History.

The first disposable server stopped during a tool usage-limit interruption. Its
recorded browser booking/approval/closure results were retained as evidence; the
runner was restarted in a fresh database to finish removal, limits and cancellation
checks. No application database was accessed for these tests. Responsive and
accessibility coverage remains limited to the checks recorded elsewhere below.

The 9 December 2026 review used the actual application and API with the disposable
database, not mocked browser responses. Staff queue views were inspected at
320 × 568, 390 × 844, 768 × 1024 and 1440 × 900. DOM measurements found no page-level
horizontal overflow. Additional width samples around 640 and 1024 exercised shell
breakpoint transitions; they do not establish every possible intermediate layout.
The already-present top-bar `sm:min-w-max` adjustment was preserved and included
in these checks, not newly authored during this continuation.

Observed interactions include notification deep links, real coordinator approval,
disabled rejection without a reason, advisor facility multi-selection, calendar
selection, hall submission/withdrawal, pending-empty history, normal-student
booking/cancellation, personal calendar counts and the student hall-page redirect.
At 320 pixels the inspector scrolls within the short viewport; Tab from its last
action remained inside it. Escape restored focus to Inspect availability. Successful
approval restored focus to the page heading. Mobile navigation exposed Sign out.

| Capture                                                               | Evidence                                                 |
| --------------------------------------------------------------------- | -------------------------------------------------------- |
| [Staff queue, 320](screenshots/rooms/hall-queue-320.jpg)              | Narrow, scrolled queue actions and focus indication.     |
| [Staff queue, 390](screenshots/rooms/hall-queue-390.jpg)              | Pending request, organizer, Cairo time and task actions. |
| [Staff queue, 768](screenshots/rooms/hall-queue-768.jpg)              | Tablet layout and navigation shell.                      |
| [Staff queue, 1440](screenshots/rooms/hall-queue-1440.jpg)            | Desktop sidebar and approval queue.                      |
| [Inspector, 320](screenshots/rooms/hall-inspector-320.jpg)            | Short-screen physical details and date inspection.       |
| [Rejection, 390](screenshots/rooms/hall-rejection-390.jpg)            | Required reason and disabled submit.                     |
| [Advisor request, 390](screenshots/rooms/hall-request-390.jpg)        | Approval-required copy and fictional purpose.            |
| [Personal calendar, 390](screenshots/rooms/personal-calendar-390.jpg) | Real ordinary bookings and day agenda.                   |

**Not verified:** actual 200% browser zoom, an active reduced-motion preference,
screen-reader output, physical touch devices, continuous breakpoint sweeps, every
loading/error variant, and every page/role at all four sizes. Zoom shortcuts did
not change the measured viewport/device scale, so this is not counted as a zoom
pass. Automated interaction and backend suites cover additional states but do not
replace these manual observations. Remaining manual review is recorded in
[the follow-up](../.agent/follow-ups/room-location-review.md).
