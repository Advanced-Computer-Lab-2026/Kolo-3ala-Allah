# Room location and hall workflow: remaining manual review

The 10 December functional regression is recorded in the
[delivery guide](../../docs/room-location-delivery.md#10-december-2026-functional-regression).
It covered automatic room/hall searches, ordinary booking, organizer conflict
recovery, club-head submission and coordinator approval, closure cancellation and
removal history, booking-limit rejection, cancellation release and personal history
in a disposable database. The isolated HTTP runner passed 12 groups, the room/club
backend suite passed 302 tests and the room/hall UI suite passed 93 tests. Remaining
device/accessibility and exhaustive state coverage below is still pending.

## Reserve a room automatic selections (10 December 2026)

The calendar and selection controls were reviewed in the live in-app browser at
320×568, 390×844, 768×1024 and 1440×900, plus sampled 1023/1024/1200 widths.
No page-level horizontal overflow was measured. Date, duration, attendance and
facilities updated results automatically, including an empty result and recovery
from invalid attendance; keyboard focus stayed with the controls. The expanded
facilities picker was inspected on phone and desktop, and desktop sidebar states
were sampled. Review used existing fictional demo data without creating a booking.
Actual 200% zoom, active reduced-motion behavior, screen-reader output, physical
touch and a continuous breakpoint sweep remain untested. Automated room tests cover
the updated search interaction and unchanged booking and hall request workflows.
`pnpm check` passed after this change, including 665 web tests and both builds.

Request a hall now shares this layout and automatic search behavior. Its live
in-app browser review covered 320×568, 390×844, 768×1024 and 1440×900 plus
1023/1024/1200 widths, automatic date/duration/attendance/facility changes, empty
results, invalid attendance recovery, keyboard focus and the phone request dialog.
No page-level horizontal overflow was measured. The dialog retained its pending
request and staff-approval explanation and explicit Submit action; it was closed
without creating another live request. Zoom, reduced motion, screen readers and
physical touch remain pending as above.
`pnpm check` passed for the hall UI update: 666 web tests, 2,087 API tests
(387 existing skips), formatting, lint, typechecking and both builds.

Club records and administrator-managed student club-head assignments now use the hall-request
approval workflow. Club heads are labeled in their profile and workspace, can submit lecture-hall
requests, and coordinators or administrators can approve them. Include a club-head submission and
staff approval in the remaining live browser review below.

On 10 December 2026, the live in-app browser flow verified administrator club creation
and list refresh, Omar Ahmed's Robotics club-head request for H1 on 12 December
15:00–16:00 Cairo, coordinator approval, the linked confirmed reservation, and the
approved status visible after signing back in as the club head. The labeled test
club and confirmed booking remain in the application database. This was a functional
check at the browser's existing narrow viewport, not a full responsive/accessibility
review. The shared hall validator now relies on the transaction-time advisor or
club-head claim made by the hall workflow. Club list reads no longer await model
index initialization, which can retain a rejected promise after an index migration.
The subsequent `pnpm check` passed using the cached MongoDB binary, including
formatting, lint, typechecking, the API/web test suites and both production builds.

The functional implementation and real authenticated verification are recorded in
[the delivery guide](../../docs/room-location-delivery.md). Existing tests are
protected; do not change them to accommodate a review failure.

The 9 December 2026 in-app browser review covered real coordinator, advisor and
normal-student interactions with a disposable API/database. Four queue viewport
sizes, selected nested dialogs, sampled breakpoints and keyboard focus were checked.
The remaining items are verification limits, not deferred hall eligibility features:

- Verify actual 200% browser zoom and active `prefers-reduced-motion` behavior.
  Browser zoom shortcuts did not change the measured scale in this environment;
  do not describe that attempt as a pass.
- Extend running-page coverage to administrator/advising-student interactions,
  every affected page at all required sizes, dense/long-name records, rapid
  repeated actions, interrupted transitions and every loading/error recovery state.
- Review screen-reader output, physical touch devices and a continuous breakpoint
  sweep. The existing DOM overflow measurements are sampled evidence only.

Use the isolated runner in the guide, fictional data and the approved Chronos
design. Update this entry with actual evidence as each gap is closed; remove it
when no manual checks remain. Do not edit root README.

## Schedule-derived setup follow-up

The new staff setup is documented in
[the schedule-derived delivery notes](../../docs/schedule-derived-room-availability.md).
It still needs live browser review at the required viewports, keyboard focus,
reduced motion and 200% zoom. With explicit user authorization, the three tests in
staff-workflows.test.tsx that asserted the retired manual-hours/review interface
now cover calculated availability, direct activation and selected weekly permissions.
The web suite passes all 664 tests.
