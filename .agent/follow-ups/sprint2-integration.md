# Sprint 2 integration follow-ups

Recorded 14 November 2026, after `main` was merged into `feat/sprint2-integration`
(merge `f748403`, pending-work fix `ab67922`). These items were found while checking
the branch's REQ-121–126 work against `.agent/requirements/requirements.md`. Each one
is unimplemented or partial. The workbook defines the expected behavior; confirm it
there before building. Remove an item from this file when it ships.

## 1. Record schedule processing and reopening automatically (REQ-81, REQ-82 → REQ-123)

**State:** The REQ-123–126 history page, filters, search and CSV export read
`ScheduleWorkflow` actions with `action: "processed" | "reopened"`. No production
code writes those actions, because REQ-81 (process) and REQ-82 (reopen) are not
implemented on `main` or on this branch. The history only shows seeded or test records.

**To do:** When REQ-81/82 are built, call `recordScheduleActivity` from
`apps/api/src/domains/schedules/activity-recording.ts` inside the **same MongoDB
transaction** as the schedule mutation. Pass:

- `actorUserId`, `actorRole`, `actorName`, `actorEmail`: a snapshot of the acting
  staff member. REQ-12 requires history to survive removing that advisor, so do not
  rely on a later account lookup.
- `revision`: the schedule version that was processed or reopened.
- `sourceId`: the schedule ID.
- `reason`: required for `reopened`. The recorder throws if it is blank.

Workbook rules to enforce on the backend:

- REQ-81: processing is blocked while any slot-change request is Pending or while a
  required approval or payment choice is unresolved.
- REQ-82: reopening returns the schedule to Draft and hides it from the student until
  it is marked Ready for Student Review again.

Add integration tests showing that a failed mutation records no history and that a
successful one records exactly one entry.

## 2. Workflow actions not written by main's request workflows (REQ-122 status column)

**State:** Pending-work statuses come from `ScheduleWorkflow.actions`
(`apps/api/src/domains/schedules/workflow.ts`). `main` creates the `draft` action
(REQ-62), but the following advising actions are never written:

| Action                         | Expected writer                                 |
| ------------------------------ | ----------------------------------------------- |
| `ready-for-student-review`     | REQ-80 (not implemented)                        |
| `change-request-pending`       | REQ-40 slot-change submission / REQ-48 decision |
| `pending-approval`             | REQ-83 extra-hours request / REQ-87 decision    |
| `awaiting-payment-choice`      | REQ-87 approval / REQ-90–93 settlement          |
| `deferred-to-next-installment` | REQ-92 confirmation                             |
| `ready-to-process`             | REQ-81 prerequisites (not implemented)          |
| `processed`, `reopened`        | REQ-81, REQ-82 (see item 1)                     |

As a workaround, `getPendingWork` (`apps/api/src/domains/schedules/activity-service.ts`)
reads Pending slot-change requests and open extra-hours requests directly and uses
them as the blocking step. The **status** column still shows the last stored action,
for example `draft`, while a request is open.

**To do:** Decide whether these workflows should append workflow actions in their
existing transactions, as REQ-122 says statuses are system-derived from completed
actions. If they should, add the writes and keep the direct request reads only for the
request list. Do not let advisors set statuses manually.

## 3. Coordinator-owned graduation and exit-exam requests on pending work (REQ-122, optional)

**State:** Pending work does not list submitted graduation plans awaiting a decision
(REQ-107/113) or exit-exam requests awaiting a decision (REQ-108/109). REQ-122's
workbook note lists swap, draft, review, change-request, approval, settlement and
processing states only, so this is a judgment call, not a confirmed gap.

**To do, if wanted:** Follow the pattern of `getOpenExtraHoursRequests`
(`apps/api/src/domains/finance/activity-service.ts`): a small read in the owning
domain, a new request `type`, and tests in
`apps/api/src/domains/schedules/pending-work-requests.integration.test.ts`.

## 4. Verification still pending

- Real SMTP provider and inbox delivery for password reset (REQ-2) and advisor
  membership email (REQ-13). Only Mailpit and `pnpm --filter @chronos/api verify:smtp`
  connection checks have been run.
- Browser review of `/pending-work` showing the new slot-change and extra-hours
  request groups, at phone, tablet and desktop widths.
- Remote GitHub Actions run for the merged branch.

## 5. REQ-117 student notifications not yet wired (REQ-80, REQ-81, REQ-82, REQ-102)

**State:** REQ-117 is wired for swap opened/completed, slot-change decisions, extra-hours
decisions, wallet/gateway payment success, recorded gateway failure/cancellation, deferred
charges, graduation-plan acceptance and exit-exam decisions (see the REQ-117 section of
`docs/notifications.md`). The events below have exported, unit-tested helpers
(`apps/api/src/domains/notifications/req117-notifications.test.ts`) but no caller, because
the producing workflow does not exist on `main`.

**Rules for every helper:** call it inside the **same MongoDB transaction** as the
workflow's conditional write, after that write succeeds, passing the transaction `session`.
Never call it after commit or outside a transaction. Build the input from the record read or
returned in that transaction. If the helper throws, let the transaction abort. Event IDs are
stable per occurrence, so a retried transaction does not duplicate the notification.

| Event (type)                                                    | Blocking requirement | Helper and file                                                                                                                                   | Where to call it                                                                                                                                                                                                                                                                                                  | Recipient rule                                                                               | Event ID                                                               |
| --------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Schedule ready for review (`schedules.ready-for-review`)        | REQ-80               | `notifyScheduleReadyForReview(schedule, occurredAt, session)`, `apps/api/src/domains/schedules/req117-notifications.ts`                           | The REQ-80 service function that pushes the `ready-for-student-review` workflow action for a validated draft, in the transaction that pushes that action. Do not add it to `replaceAdvisingScheduleSlot` (`schedules/slot-change-service.ts`): that re-stamp is covered by the slot-change decision notification. | `schedule.studentUserId` of the `StudentSchedule`; skipped when `kind !== "advising"`.       | `schedules:<scheduleId>:ready-for-review:<revision>`                   |
| Schedule processed (`schedules.processed`)                      | REQ-81               | `notifyScheduleProcessed(schedule, occurredAt, session)`, same file                                                                               | The REQ-81 processing function, in the transaction that pushes the `processed` action and calls `recordScheduleActivity` (item 1).                                                                                                                                                                                | Same as above.                                                                               | `schedules:<scheduleId>:processed:<revision>`                          |
| Schedule reopened (`schedules.reopened`)                        | REQ-82               | `notifyScheduleReopened(schedule, reason, occurredAt, session)`, same file                                                                        | The REQ-82 reopening function, in the transaction that pushes the `reopened` action; pass the required reason (the builder throws when it is blank).                                                                                                                                                              | Same as above.                                                                               | `schedules:<scheduleId>:reopened:<revision>`                           |
| Paid amount refunded (`finance.refund-issued`)                  | REQ-102              | `notifyExtraHoursRefunded({ request, refundTransactionId, amount, refundedAt }, session)`, `apps/api/src/domains/finance/req117-notifications.ts` | The REQ-102 refund function, in the transaction that credits the wallet (`refund-credit` `WalletTransaction`) and revokes the hours/courses, after the conditional write that prevents a second refund.                                                                                                           | `request.studentUserId` of the `ExtraHoursRequest` (advising students only by construction). | `finance:extra-hours:<requestId>:refunded:<refundTransactionId>`       |
| Deferred charge cancelled (`finance.deferred-charge-cancelled`) | REQ-102              | `notifyDeferredChargeCancelled({ request, chargeId, cancelledAt }, session)`, same file                                                           | The REQ-102 cancellation function, in the transaction that sets the `DeferredCharge` to `cancelled` and revokes the hours/courses.                                                                                                                                                                                | Same as above.                                                                               | `finance:extra-hours:<requestId>:deferred-charge-cancelled:<chargeId>` |

**Test to add when wiring each one:** a replica-set integration test following
`apps/api/src/domains/notifications/req117-student-notifications.integration.test.ts`:

1. Success: exactly one notification of the type, to that student only, with the event ID
   above and link (`/schedule` or `/wallet`); no other student or staff receives one.
2. Failed validation, forbidden caller or lost conditional write: nothing is published.
3. `vi.spyOn(notifications, "publish").mockRejectedValueOnce(...)`: the workflow's write rolls
   back (schedule action/revision, wallet balance, charge status unchanged).
4. Retry or a repeated action does not add a second notification.
5. Schedule helpers: a standard (normal-student) schedule produces no notification.

Then move the row from "Helper only" to "Implemented" in the REQ-117 tables of
`docs/notifications.md` and `docs/test-scenarios.md` (case REQ117-12).

**Judgment calls a later agent might revisit:**

- A **rejected graduation plan** sends nothing to the student. REQ-114 shows the plan only
  after acceptance and REQ-113 returns a rejected plan privately to its Advisor
  (`graduation/req117-notifications.ts`, `graduationPlanAcceptedNotification` returns `null`).
- An **approved slot change** re-stamps `ready-for-student-review` at the new revision; only the
  slot-change decision notification is sent, not a separate "ready for review".
- **Auto-withdrawn swap requests** (`withdrawOpenSwapRequestsForStudents`, run during swap
  completion) send nothing; withdrawal is not a REQ-117 event.
- **"Open" swap** means the requester is told their own request is open. Eligible students in
  the desired groups are not notified of other students' open requests ("own requests" rule).
- **Gateway failure/cancellation** is notified per recorded attempt
  (`finance:extra-hours:<id>:payment-<failed|cancelled>:<attempt>`). The sandbox always
  approves, so this path is exercised only by tests.
- **Reopening reason** is included in the student's notification text.
- **Demo:** the submitted graduation plan for `advising-student-9` is seeded directly (demo
  students have more than a year of remaining courses, so REQ-106 submission validation would
  fail). REQ-117 seeds no exit-exam request of its own: its live
  decision reuses REQ-120's pending CSEN 603 request for `advising-student-8` (Hana Khaled),
  so `advising-student-10` (Dina) stays free for REQ-120's live REQ-108 request. REQ-117's
  pending extra-hours fixture is created through REQ-83, so it adds one live REQ-120
  Coordinator notice (`req117DemoCoordinatorNoticeCount` in `demo-req117.ts`); demo count
  assertions include it.

## 6. REQ-119 advisor notifications: remaining gaps

Recorded 14 November 2026 on `feat/req-119-advisor-notifications`. See the REQ-119
section of `docs/notifications.md`.

- **Deep links.** Slot-change notices open `/slot-change-requests` because that page has
  no URL for one request. To open the request directly, add a query parameter such as
  `?request=<id>` that selects the request on that page, then change
  `slotChangeNotificationActionUrl` in `apps/api/src/domains/requests/req119-notifications.ts`.
- **Demo cleanup of REQ-40 samples.** `pnpm demo:delete` removes the REQ-119 withdrawn
  example request, but not Salma Nasser's two Pending CSEN 501 requests from
  `requests/demo-requests.ts`. Those requests remain, without a profile, after cleanup.
  This predates REQ-119.
- **Browser check.** The live walkthrough is covered by
  `infrastructure/req119-demo.integration.test.ts` through the services. It has not been
  run in a browser at phone, tablet and desktop widths.

## 7. REQ-120 financial-reversal notifications (REQ-102 → REQ-120)

Recorded 14 November 2026 on `feat/req-120-coordinator-notifications`; REQ-96 status
updated 16 November 2026.

**State:** REQ-120 notifies Coordinators of submitted graduation plans and of exit-exam,
mandatory-course removal and extra-hours requests (see `docs/notifications.md`). REQ-96
Advisor withdrawal is implemented: it records a withdrawn status and actor/time for an
Advisor's own Pending request before a Coordinator decision. The fifth trigger, a
financial-reversal request requiring action, still has no producer because REQ-102 and
the cancellation state that makes a request eligible are unavailable:

- `ExtraHoursRequest.status` is `pending | awaiting-payment-choice | deferred | paid | rejected | withdrawn`.
  There is no cancelled request state; `withdrawn` applies only to an Advisor's own Pending
  request before Coordinator decision and is not eligible for a financial reversal.
- REQ-102 (refund a paid charge or cancel an unpaid deferred charge for an eligible cancelled
  request) is not implemented. No production code writes `DeferredCharge.status: "cancelled"`
  or a refund `WalletTransaction`; only demo seeds do.
- `gatewayPaymentStatus: "cancelled"` records a cancelled gateway payment attempt, not a
  cancelled request, and needs no reversal.

**To do when REQ-102 (and the cancellation that makes a request eligible) lands:** in the
finance transaction that moves an approved, paid or deferred request into the cancelled
state that awaits a refund or charge cancellation, add a builder and publish to
`findActiveCoordinatorUserIds(session)` from
`apps/api/src/domains/accounts/req120-coordinator-recipients.ts`, following
`apps/api/src/domains/finance/req120-notifications.ts`:

- type `finance.reversal-requested`; event ID `finance:reversal:<requestId>:requested`
  (add a revision if a request can be cancelled more than once);
- body naming the student, courses and the amount to refund (paid) or remove from the next
  installment (deferred); action link to the Coordinator's reversal page;
- tests: every active Coordinator once, nothing on rejected cancellation, rollback when
  publish fails, and add `finance.reversal-requested` to `req120NotificationTypes` in
  `apps/api/src/domains/notifications/demo-req120.ts` plus a demo example.

Do not notify on the REQ-102 refund itself: that is the Coordinator's own action.

**Related gap:** REQ-69 (Coordinator approves or rejects a mandatory-course removal) has an
API but no page, so `advising.mandatory-removal-requested` links to `/pending-work`, which
lists pending removals. Point the link at the decision page when it exists.

## 8. REQ-77 browser review and replacement screenshots

**State:** The draft slot replacement workflow and API are implemented and passed focused
replica-set, HTTP and web component tests plus `pnpm check` on 15 November 2026. The
available CUA environment reported no browser, so the changed timetable view has not been
reviewed at the required phone, tablet and desktop sizes. Existing REQ-76 screenshots show
initial assignment and do not document replacing an assigned group.

**To do:** When a browser is available, use fictional data to change one component group
while retaining the other current groups. Check 320 × 568, 390 × 844, 768 × 1024 and
1440 × 900, plus intermediate widths, 200% zoom, keyboard interaction and reduced motion.
Capture the running application for Advisor and/or Coordinator in `docs/screenshots/` and
update the README captions with route, role, REQ-77 and capture date. Record device and
accessibility checks that remain untested.

## 9. REQ-78 browser review and removal screenshots

**State:** Advisor and Coordinator can remove an assigned lecture, tutorial or lab group
from an open advising draft. Replica-set tests cover transactional seat release, rollback,
concurrent removal, a race to claim released capacity, and restoration through the existing
assignment/change workflows. When restoration encounters a newer retained offering, the
backend validates every retained assigned group against current published slots and checks
clashes across all retained courses before refreshing revisions in the same transaction.
Harmless edits can be refreshed; missing slots, incomplete groups, unpublished offerings and
clashes block atomically with a course-specific error. HTTP and component tests also pass.
The CUA environment has no browser tabs, so the running timetable has not been reviewed for
this interaction and no REQ-78 screenshot has been captured. The prior REQ-76/77 screenshots
do not show removal.

**To do:** When a browser is available, use fictional data to remove one component group as
Advisor or Coordinator, confirm the other sessions remain and a later component assignment
works. Review at 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 and intermediate widths;
check keyboard navigation, reduced motion and 200% zoom. Capture the running page in
`docs/screenshots/` and update the README caption with route, role, REQ-78 and capture date.
Record physical-device and screen-reader checks that remain untested.

## 10. REQ-96 advisor withdrawal browser review

**State:** Pending extra-hours requests can be withdrawn by their requesting Advisor
while that Advisor remains assigned to the student. The API claim is conditional on
`status: "pending"`, stores the actor and UTC timestamp, and races against the production
Coordinator approval claim; replica-set and drawer component tests pass. The CUA
environment has no browser, so the running student-details drawer has not been checked
at the required viewport sizes and no REQ-96 screenshot exists. REQ-102 approved-request
cancellation/refund is still unavailable and is not part of REQ-96.

**To do:** With fictional data, withdraw one Pending request from the Advisor's assigned
student details drawer, then confirm the request remains visible as Withdrawn and the
withdraw action is absent. Review 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 and
intermediate widths, 200% zoom, keyboard navigation and reduced motion. Capture the
running app and add a README caption for route, Advisor role, REQ-96 and capture date.
Record physical-device and screen-reader checks that remain untested.

## Local test environment note

`apps/api/src/domains/accounts/req70-eligible-courses.integration.test.ts` uses
`mongodb-memory-server`, which downloads a `mongod` binary on first use and times out
offline. Point it at an installed binary instead, for example on Windows:

```bash
MONGOMS_SYSTEM_BINARY="C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe" pnpm check
```
