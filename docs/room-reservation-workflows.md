# Room reservations: final demonstration workflows

For initialized accounts and the Learning Commons inventory, see the
[live walkthrough](feature-walkthrough.md#2-book-a-room-and-approve-an-event-hall).
The steps here use the [disposable room runner](room-reservations-delivery.md#disposable-fictional-demonstration).
Use the date and temporary password printed at startup. The printed date is
tomorrow in Cairo. The [hall delivery guide](room-location-delivery.md) covers
the separate verification fixtures for hall approvals and weekly permissions.

## Administrator: activate a room

Sign in as `rooms.admin@guc.edu.eg`. Open **Manage rooms** in Campus navigation. The management tabs include **Rooms**,
**Reservations**, **Hall requests**, **Closures** and **Booking limits**.

In Room catalogue, search for `LA-101`. Its room details are ready for review. Open **Edit LA-101** to inspect capacity, hours and the facilities
dropdown. Select Whiteboard and Projector, save, then open **Availability and permissions**.
Inspect a Cairo date, confirm the physical details and choose all free time or
selected weekly hours before enabling bookings. Saving metadata alone does not
enable bookings. Alternatively,
Discovered teaching rooms can search `LA-303`: **Create room** needs staff-supplied
details, or **Assign to existing room** adds the unique teaching alias. Discovery
is not an existing room-detail screen.

Expected result: LA-101 is bookable. Its draft 10:00–11:00 teaching slot does not
occupy the room; the published 14:00–15:00 teaching slot does. Booking limits start
at 30-minute increments, two hours, fourteen days ahead and three upcoming bookings.
Both administrators and coordinators can manage these settings.

## Normal student: search and reserve

Sign in as `rooms.normal@student.guc.edu.eg`. Open **Room booking** in Campus
navigation. Enter the printed date, choose one hour and four people, then select
Whiteboard and Projector under Facilities. Availability updates automatically.
Open the time choices for LA-101 and reserve 10:00 Cairo with
purpose **Design project meeting**. Confirmation is required before the
booking is created. Double submission or an unchanged retry must not create a
second reservation. Another booking cannot take the same room/time.

Open **My reservations** through navigation or the contextual confirmation link.
The list displays the 10:00–11:00 booking with its date and status. Keep this booking for the closure walkthrough.

## Advising student: own bookings and cancellation

Sign in as `rooms.advising@student.guc.edu.eg`. Open **My reservations**. The list includes LA-202 at 12:00–13:00 on the printed date,
with purpose **Project rehearsal**. It is separate from the normal
student's booking and should be visible only to its owner and authorized staff.

Use **Reserve a room** to book LA-202 at 09:00–10:00 for two people with Whiteboard,
purpose **Advising study meeting**. In My reservations, cancel the 09:00 record.
Confirm cancellation, optionally entering **Meeting moved**.

Expected result: the upcoming count decreases, 09:00 becomes available again,
and History/All retains the cancelled entry on its original booking date. The
12:00 reservation remains confirmed. Confirmation/cancellation notices appear
in Notifications. This workflow does not enroll a student in academic courses.

## Advisor: personal booking with the same limits

Sign in as `rooms.advisor@guc.edu.eg`. **Room booking** includes **Reserve a room**,
**My reservations**, **Request a hall** and **My hall requests**. Each tab has a
separate **Events** button that opens the advisor's drawer. For **Reserve a room**,
search the printed date, one hour, two people, Whiteboard;
book LA-101 at 11:00–12:00 with purpose **Advising consultation**.
This is adjacent to the normal student's booking and is allowed.

Expected result: one personal reservation and confirmation notice. The advisor
has the same limits, conflict rules, reservation list, history and future cancellation
rights as students. The advisor cannot access staff room management, other
organizers' details or staff cancellation. Keep this booking for the closure.

For a lecture hall, select a time under **Request a hall**. Choose an owned event
under **Attach an event (optional)** before submitting. The advisor can check the
request on the Events page or in My hall requests. Staff approval confirms the
reservation for the selected event.

## Coordinator: calendar oversight and closure recovery

Sign in as `rooms.coordinator@guc.edu.eg`. Open **Manage rooms → Reservations**. The staff view has filters, a month calendar
and a selected-day agenda.
Select the printed date. Filter to LA-101 and Upcoming, then apply. The calendar
count is two and the agenda identifies the 10:00 normal-student and 11:00 advisor
bookings, including organizer and purpose. Date-range filters also constrain the
calendar; clear them to browse other dates/months. Counts include matching records
beyond the first API page. Arrow keys move through dates; Page Up/Down changes month.

Open **Rooms → Closures**, create a LA-101 closure on that date from 10:00–12:00,
with reason **Projector maintenance**. Read the automatic-cancellation
warning before submitting. Expected result: one closure and **two cancellations**.
The closure, cancellations and organizer notices commit together. An overlapping
ongoing reservation rejects the entire operation; choose a later compatible
interval rather than attempting to cancel a started booking.

Back in Room reservations, choose Cancelled or All and the same day. Both records
retain the closure reason, staff actor and timestamp. As the normal student and
advisor, open **My reservations**, choose **History** and check Notifications:
each sees their own cancelled booking and the exact closure reason. Availability
keeps the closed interval unavailable. Removing the closure requires a reason;
use **Maintenance completed**. Availability returns where no teaching or
other occupancy exists, but cancelled bookings are not reinstated.

Administrators have the same oversight/closure permissions. Staff can also cancel
an individual future reservation from its agenda action, with a required reason.
The two staff roles do not gain personal booking through these management screens.

## Timetable conflicts and uncertain results

For a separate fresh run, create the normal student's LA-101 10:00 booking,
then try publishing the MET 981 draft as administrator. Publication returns an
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

In staff oversight, use Tab to reach calendar navigation and the selected date. Arrow keys move one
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
