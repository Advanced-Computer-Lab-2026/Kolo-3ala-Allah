# Room location and hall workflow: remaining manual review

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
reduced motion and 200% zoom. Three preserved tests in staff-workflows.test.tsx
assert the retired manual-hours/review interface; the current user instruction
prohibits changing them. New tests cover the replacement behavior.
