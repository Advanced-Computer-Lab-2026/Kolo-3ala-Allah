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

## Local test environment note

`apps/api/src/domains/accounts/req70-eligible-courses.integration.test.ts` uses
`mongodb-memory-server`, which downloads a `mongod` binary on first use and times out
offline. Point it at an installed binary instead, for example on Windows:

```bash
MONGOMS_SYSTEM_BINARY="C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe" pnpm check
```

## REQ-120 financial-reversal notifications (REQ-96, REQ-102 → REQ-120)

Recorded 14 November 2026 on `feat/req-120-coordinator-notifications`.

**State:** REQ-120 notifies Coordinators of submitted graduation plans and of exit-exam,
mandatory-course removal and extra-hours requests (see `docs/notifications.md`). The
fifth trigger, a financial-reversal request requiring action, has no producer because no
such state exists on `main`:

- `ExtraHoursRequest.status` is `pending | awaiting-payment-choice | deferred | paid | rejected`.
  There is no cancelled or withdrawn request state.
- REQ-96 (withdraw before approval) and REQ-102 (refund a paid charge or cancel an unpaid
  deferred charge for an eligible cancelled request) are not implemented. No production code
  writes `DeferredCharge.status: "cancelled"` or a refund `WalletTransaction`; only demo seeds do.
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
