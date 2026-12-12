# Room reservations: final demonstration workflows

For accounts and rooms initialized by `pnpm demo:init`, follow the
[live walkthrough](feature-walkthrough.md). The steps below use the separate
disposable room runner.

Use the [isolated demonstration setup](room-reservations-delivery.md#disposable-fictional-demonstration).
These accounts and room codes belong to that disposable runner. They are not
promised records in the team's normal database: a teaching label such as
`Demo C1.101` is a discovery candidate until staff create or assign a room and
confirm its details and reservation permissions. Never assume discovery supplies
its capacity or opening hours. For the newer hall approval/weekly-permission
workflow and its separate Verify fixtures, use the
[location and hall delivery guide](room-location-delivery.md).

Use the **Cairo demonstration date printed at startup** for every booking below.
It is tomorrow relative to startup, rather than a permanently hard-coded date.
Use the temporary password printed by the runner; no password is stored here.
Respect the sign-in rate limit when switching accounts. All example purposes and
closure reasons below are fictional. Restarting the runner resets its data.

## Administrator: activate a room

Sign in as `rooms.admin@guc.edu.eg`. Open **Rooms** in Campus navigation.
The room-management navigation contains **Rooms**, **Closures** and **Booking
limits**; reservation oversight has its own sidebar destination.

In Room catalogue, search for `DEMO-101`. It already has fictional verified details
but needs confirmation. Open **Edit DEMO-101** to inspect capacity, hours and the facilities
dropdown. Select Whiteboard and Projector, save, then open **Availability and permissions**.
Inspect a Cairo date, confirm the physical details and choose all free time or
selected weekly hours before enabling bookings. Saving metadata alone does not
enable bookings. Alternatively,
Discovered teaching rooms can search `DEMO-303`: **Create room** needs staff-supplied
details, or **Assign to existing room** adds the unique teaching alias. Discovery
is not an existing room-detail screen.

Expected result: DEMO-101 is bookable. Its draft 10:00–11:00 teaching slot does not
occupy the room; the published 14:00–15:00 teaching slot does. Booking limits start
at 30-minute increments, two hours, fourteen days ahead and three upcoming bookings.
Both administrators and coordinators can manage these settings.

## Normal student: search and reserve

Sign in as `rooms.normal@student.guc.edu.eg`. Open **Room booking** in Campus
navigation. Enter the printed date, choose one hour and four people, then select
Whiteboard and Projector under Facilities. Availability updates automatically.
Open the time choices for DEMO-101 and reserve 10:00 Cairo with
purpose **Fictional design project meeting**. Confirmation is required before the
booking is created. Double submission or an unchanged retry must not create a
second reservation. Another booking cannot take the same room/time.

Open **My reservations** through navigation or the contextual confirmation link.
Open **Choose a reservation date** and select the booking date to see the count
and the 10:00–11:00 agenda entry. Keep this booking for the closure walkthrough.

## Advising student: own bookings and cancellation

Sign in as `rooms.advising@student.guc.edu.eg`. Open **My reservations** and select
the printed date: the runner already provides a DEMO-202 booking at 12:00–13:00,
with purpose **Fictional project rehearsal**. It is separate from the normal
student's booking and should be visible only to its owner and authorized staff.

Use **Reserve a room** to book DEMO-202 at 09:00–10:00 for two people with Whiteboard,
purpose **Fictional advising study meeting**. In My reservations, select that date
and the cancellation action identifying 09:00, rather than the 12:00 booking.
Confirm cancellation, optionally entering **Fictional meeting moved**.

Expected result: the upcoming count decreases, 09:00 becomes available again,
and History/All retains the cancelled entry on its original booking date. The
12:00 reservation remains confirmed. Confirmation/cancellation notices appear
in Notifications. This workflow does not enroll a student in academic courses.

## Advisor: personal booking with the same limits

Sign in as `rooms.advisor@guc.edu.eg`. **Room booking** includes **Reserve a room**,
**My reservations**, and **Events**. Search the printed date, one hour, two people, Whiteboard;
book DEMO-101 at 11:00–12:00 with purpose **Fictional advising consultation**.
This is adjacent to the normal student's booking and is allowed.

Expected result: one personal reservation and confirmation notice. The advisor
has the same limits, conflict rules, calendar, history and future cancellation
rights as students. The advisor cannot access staff room management, other
organizers' details or staff cancellation. Keep this booking for the closure.

## Coordinator: calendar oversight and closure recovery

Sign in as `rooms.coordinator@guc.edu.eg`. Open **Room reservations** in Campus
navigation. It has reservation filters, a month calendar and selected-day agenda;
it has no Rooms/Closures/Booking limits or redundant Reservations tab strip.
Select the printed date. Filter to DEMO-101 and Upcoming, then apply. The calendar
count is two and the agenda identifies the 10:00 normal-student and 11:00 advisor
bookings, including organizer and purpose. Date-range filters also constrain the
calendar; clear them to browse other dates/months. Counts include matching records
beyond the first API page. Arrow keys move through dates; Page Up/Down changes month.

Open **Rooms → Closures**, create a DEMO-101 closure on that date from 10:00–12:00,
with reason **Fictional projector maintenance**. Read the automatic-cancellation
warning before submitting. Expected result: one closure and **two cancellations**.
The closure, cancellations and organizer notices commit together. An overlapping
ongoing reservation rejects the entire operation; choose a later compatible
interval rather than attempting to cancel a started booking.

Back in Room reservations, choose Cancelled or All and the same day. Both records
retain the closure reason, staff actor and timestamp. As the normal student and
advisor, select that day in My reservations → History and check Notifications:
each sees their own cancelled booking and the exact closure reason. Availability
keeps the closed interval unavailable. Removing the closure requires a reason;
use **Fictional maintenance completed**. Availability returns where no teaching or
other occupancy exists, but cancelled bookings are not reinstated.

Administrators have the same oversight/closure permissions. Staff can also cancel
an individual future reservation from its agenda action, with a required reason.
The two staff roles do not gain personal booking through these management screens.

## Timetable conflicts and uncertain results

For a separate fresh run, create the normal student's DEMO-101 10:00 booking,
then try publishing the DEMO 101 draft as administrator. Publication returns an
actionable reservation conflict and preserves the booking. Follow **Review
reservation (new tab)** to its exact record, explicitly cancel with a reason,
then return and retry publication. The target opens independently of calendar
month/filter state. **Back to reservation calendar** restores normal oversight.
Timetable and protected room edits still require this explicit recovery; their
behavior differs from automatic closure cancellation.

After a network timeout, a missing response does not prove failure. Retry the
unchanged booking/closure request using the form's retained key and payload.
Uncertain-result forms preserve fields to avoid creating a different request.
Review current records before starting over. Keyed closure replay does not repeat
cancellations or notices, and replaying a removed closure does not recreate it.
See the [operational guide](room-reservations-delivery.md#demonstration-and-recovery)
for policy, privacy, opening-hour and timetable restrictions.

## Keyboard and responsive review

Use Tab to reach calendar navigation and the selected date. Arrow keys move one
day/week, Home/End move to week edges and Page Up/Down move by month. Selected
day and today have separate indicators. Dates have full accessible names; narrow
calendars scroll inside a named region to preserve 44-pixel targets.
Facility choices have labelled checkboxes, bounded scrolling and clearing.
Escape closes a picker before its parent dialog and restores focus. Confirmation
dialogs contain focus and restore the initiating control when dismissed.

The [final verification report](room-reservation-improvements.md#step-6--complete-verification-and-documentation)
distinguishes automated checks, browser observations and unrun combinations.
Availability reflects recorded schedules, reservations and blocks; it does not
detect whether someone is physically in the room.
