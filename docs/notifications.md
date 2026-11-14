# Notifications (requirement 5 and future integrations)

All five roles can view their own inbox at `/notifications` and a preview on
the home page. The header shows an unread count. Notifications can be marked read
individually, filtered to unread, and paginated. Read state persists in MongoDB;
the UI refreshes the inbox and count after marking a notification read and polls
while the tab is active.

## HTTP contract

- `GET /api/notifications?filter=all|unread&limit=20&cursor=...`: newest first,
  up to 50 records, an opaque next cursor and the recipient's total unread count.
- `GET /api/notifications/unread-count`: current recipient's unread count.
- `PATCH /api/notifications/{notificationId}/read`: marks an own notification
  read. Repeated/concurrent calls keep its first read timestamp. Writes require
  an Origin matching `WEB_ORIGIN` or the auth URL's origin.

Every query and read update derives the recipient from the active session. A
foreign notification ID returns the same 404 as a nonexistent ID. There is no
client-accessible notification creation endpoint. The OpenAPI document and client
types are generated from the domain's Zod contracts.

## Producer API

Other backend domains call the exported `notifications` service, rather than
importing the notification model or repository:

```ts
import { notifications } from "../notifications/service.js";

// Inside the producer's transaction, after the authorized domain action succeeds:
await notifications.publish(
  {
    eventId: `schedule:${scheduleId}:review:${revision}`,
    recipientUserId: studentUserId,
    type: "schedule.ready-for-review",
    title: "Your schedule is ready for review",
    body: "Your advisor has completed your schedule. You can now review it.",
    occurredAt: new Date().toISOString(),
    actionUrl: "/profile", // Use the real workflow page when it is implemented.
    source: { area: "schedules", entityId: scheduleId },
  },
  { session },
);
```

`eventId` identifies one occurrence or version of a domain event, and must remain
stable when retrying that event. MongoDB's unique `(recipientUserId, eventId)`
index makes in-app publishing idempotent. The same event can be delivered to
different recipients. A retry does not overwrite content, delivery order or
read state. Action links must be local application paths; text renders as text.
All timestamps are UTC instants, displayed in `Africa/Cairo`.

The producer owns recipient selection and permissions. Future features must
select only users relevant to the event and their student type, request,
assignment or coordinator responsibilities. The core does not broadcast to a
role or infer recipients from an entity ID. Namespaced event types and source
references accommodate swaps, schedule review/processing/reopening, requests,
financial decisions, graduation decisions and reminders without new inbox models.

`createNotificationPublisher(adapters)` provides the channel-adapter boundary.
`createInAppAdapter()` is the implemented adapter. Additional adapters implement
`channel` and `enqueue(event, { session })`; they must enqueue durable delivery
work and respect the transaction session. A future email adapter should persist
an outbox item and deliver it after commit, with retry/idempotency handling. It
must not send email inside a workflow transaction. Email delivery workers,
deadline scheduling and the event producers for later requirements are not part
of requirement 5. Unknown channels fail before any delivery is queued.

When publishing across multiple recipients/channels, the caller must supply a
transaction if atomic delivery is needed. MongoDB operations within a session
run sequentially. Duplicate-key errors in a transaction propagate to its owner
because MongoDB aborts that transaction; the owner must retry the complete domain
transaction. Existing SMTP password recovery remains separate from this adapter.

## Demo data and verification

`pnpm demo:init` provisions academic profiles and weekly schedules for eleven tagged
student accounts and one welcome notification for each tagged demo account. It
fills missing demo profiles and skips existing academic data; running it again
does not duplicate or unread an existing welcome notification. `demo:delete`
removes those tagged demo profiles and that exact welcome event before removing
the demo accounts. Neither command changes unrelated users or their inboxes.
`users:create` and `users:delete` use the same initializer for compatibility.

`pnpm check` runs the ordinary domain/HTTP tests. To include the real MongoDB
concurrency, pagination and transaction checks against the local replica set:

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm check
Remove-Item Env:MONGODB_TEST_URI
```

Those tests create a randomly named `chronos_notification_test_*` database,
verify its exact name before dropping it, and leave the application DB untouched.
The integration suite is explicitly skipped when the test URI is absent.
The complete demo initializer is also tested against an isolated
`chronos_demo_test_*` database. These checks verify all five roles and the expanded demo profiles/inboxes,
repeat initialization, preservation of passwords and read state, production
rejection and cleanup that preserves unrelated users and data.

## REQ-117: Student notifications

[Requirement 117](../.agent/requirements/requirements.md#requirement-117) notifies Normal
and Advising Students about outcomes of their own requests and schedules. Each producer
builds its events in a `req117-notifications.ts` file in the owning domain and publishes
them with `notifications.publish(event, { session })` **inside the transaction that makes
the change**, after the conditional write succeeds. If publishing fails, the change rolls
back; a lost race, failed validation or forbidden caller publishes nothing. Recipients come
from the changed record (request owner, schedule owner, both swap participants), never a
role broadcast. Swap events can only reach normal students, because swaps are Normal
Student records; every other event belongs to an advising-only record. Event IDs are stable
per occurrence, so a retried transaction or repeated publish adds no duplicate. Shared types
and formatting live in `apps/api/src/domains/notifications/req117-notifications.ts`
(`req117NotificationTypes`). Amounts are shown in EGP; installment dates in Africa/Cairo.

### Events

| Type                                | Trigger (route)                                                                               | Recipient                   | Event ID                                                        | Link                  | State                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------- | --------------------- | --------------------- |
| `requests.swap-opened`              | Swap request created (`POST /requests/swap-requests`)                                         | Requester (normal)          | `requests:swap:<id>:opened`                                     | `/requests`           | Implemented           |
| `requests.swap-completed`           | Swap completed (`POST /requests/swap-requests/:id/complete`)                                  | Requester and completer     | `requests:swap:<id>:completed`                                  | `/requests`           | Implemented           |
| `requests.slot-change-decided`      | Slot change approved/rejected (`PATCH /requests/slot-change-requests/:id/review`)             | Requesting advising student | `requests:slot-change:<id>:decided`                             | `/schedule`           | Implemented           |
| `finance.extra-hours-decided`       | Coordinator decision (`POST /finance/extra-hours/:id/decision`)                               | Request's student           | `finance:extra-hours:<id>:decided`                              | `/wallet`             | Implemented           |
| `finance.payment-succeeded`         | Wallet or gateway payment committed (`POST /finance/extra-hours/:id/pay`)                     | Request's student           | `finance:extra-hours:<id>:paid:<walletTxId or gatewayRef>`      | `/wallet`             | Implemented           |
| `finance.payment-failed`            | Gateway attempt recorded as failed/cancelled (same route, 502 response)                       | Request's student           | `finance:extra-hours:<id>:payment-<failed\|cancelled>:<n>`      | `/wallet`             | Implemented           |
| `finance.deferred-charge-created`   | Deferral confirmed (`POST /finance/extra-hours/:id/defer`)                                    | Request's student           | `finance:extra-hours:<id>:deferred`                             | `/wallet`             | Implemented           |
| `graduation.plan-accepted`          | Plan accepted (`POST /graduation/plans/:planId/decision`)                                     | Plan's student              | `graduation:plan:<id>:accepted`                                 | `/my-graduation-plan` | Implemented           |
| `graduation.exit-exam-decided`      | Exit exam approved/rejected (`POST /graduation/students/:id/exit-exam-requests/:id/decision`) | Request's student           | `graduation:exit-exam:<id>:decided`                             | `/my-graduation-plan` | Implemented           |
| `schedules.ready-for-review`        | Schedule marked Ready for Student Review                                                      | Schedule's advising student | `schedules:<scheduleId>:ready-for-review:<revision>`            | `/schedule`           | Helper only — REQ-80  |
| `schedules.processed`               | Schedule processed                                                                            | Schedule's advising student | `schedules:<scheduleId>:processed:<revision>`                   | `/schedule`           | Helper only — REQ-81  |
| `schedules.reopened`                | Schedule reopened with a reason                                                               | Schedule's advising student | `schedules:<scheduleId>:reopened:<revision>`                    | `/schedule`           | Helper only — REQ-82  |
| `finance.refund-issued`             | Paid amount refunded to the wallet                                                            | Request's student           | `finance:extra-hours:<id>:refunded:<refundTxId>`                | `/wallet`             | Helper only — REQ-102 |
| `finance.deferred-charge-cancelled` | Unpaid deferred charge cancelled                                                              | Request's student           | `finance:extra-hours:<id>:deferred-charge-cancelled:<chargeId>` | `/wallet`             | Helper only — REQ-102 |

Helper-only producers are exported from `schedules/req117-notifications.ts`
(`notifyScheduleReadyForReview`, `notifyScheduleProcessed`, `notifyScheduleReopened`) and
`finance/req117-notifications.ts` (`notifyExtraHoursRefunded`,
`notifyDeferredChargeCancelled`). Call them inside the future workflow's transaction; see
`.agent/follow-ups/sprint2-integration.md`. Schedule helpers skip standard schedules.

### Decisions

- **Rejected graduation plans are not sent.** REQ-114 makes a plan visible to the student
  only after acceptance, and REQ-113 returns a rejected plan privately to its Advisor.
- **Ready for Student Review.** The only current writer of `ready-for-student-review` is an
  approved slot change, which re-stamps an already-released schedule at its new revision. That
  student already receives the slot-change decision (which says the updated schedule remains
  ready for review), so no second notification is sent. REQ-80 should call the helper.
- **Swap cleanup is silent.** Completing a swap withdraws the participants' other Open
  requests in the same transaction. Withdrawal is not a REQ-117 event, so it sends nothing.
- **Gateway failures** are notified because the attempt is recorded (and committed) with the
  502 response. Each attempt has its own event ID.

### Demo walkthrough

`pnpm demo:init` (`apps/api/src/domains/notifications/demo-req117.ts`) adds:

- One example per implemented type, built by the producers' builders and marked
  "(Demo example notification.)": swap examples for Mina Youssef
  (`chronos.normal-student-2@student.guc.edu.eg`), all others for Farida Mahmoud
  (`chronos.advising-student-7@student.guc.edu.eg`). Event IDs start `chronos-demo-req117-v1-`.
- Live fixtures, each created once and never recreated after it is acted on:
  an Open swap request by Omar Ahmed (group 1 → 2, through the REQ-35 service, so Omar has a
  real "swap request is open" notification); a pending extra-hours request and a submitted
  graduation plan for Adam Sherif (`advising-student-9`); a pending CSEN 603 exit-exam request
  for Dina Hossam (`advising-student-10`). Existing seeds supply Salma's two pending
  slot-change requests (`advising-student-11`), Mohamed Salah's approved EGP 1,000 request
  with an EGP 1,000 wallet and installments (`advising-student`), and Yara's gateway request
  (`advising-student-12`). The submitted plan is seeded directly because demo students have
  more than one year of remaining courses; the Coordinator's decision does not depend on that.

Walkthrough (sign in with each account, then open `/notifications`):

1. Mina: `/requests` → complete Omar's open request. Omar and Mina each receive "swap completed".
2. `advisor` (Dr. Nadia Hassan): open Salma's slot-change requests on `/slot-change-requests`,
   approve the CSEN 501 lab with a replacement and note, reject the lecture. Salma receives both.
3. `coordinator`: `/extra-hours`, search Adam's ID `64-10010`, approve or reject the pending
   request. Adam receives the decision.
4. Mohamed: `/wallet` → pay from wallet or add to the next installment. Yara: pay through the
   gateway sandbox. Each receives the payment or deferral notification.
5. `coordinator`: `/graduation-plans` → accept Adam's submitted plan; Adam receives it and sees
   the plan on `/my-graduation-plan`.
6. `coordinator`: decide Dina's exit-exam request; Dina receives it on `/my-graduation-plan`.

`pnpm demo:delete` removes, for tagged demo users only, the examples and every REQ-117
notification (including live ones), demo students' swap requests, and the tagged plan,
exit-exam and extra-hours fixtures. Integration coverage:
`req117-student-notifications.integration.test.ts` (each workflow, atomicity, races,
recipients) and `req117-demo.integration.test.ts` (rerun and cleanup); both need
`MONGODB_TEST_URI`.

## REQ-119: Advisor notifications

Advisors receive an in-app notification when they are assigned an advising student,
and when one of their assigned students submits or withdraws a slot-change request.
Each notice is published inside the transaction that makes the change. If publishing
fails, the change rolls back. A rejected change sends nothing.

| Event                      | Producer and transaction                                                                       | Recipient                                                 | `type`                           | `eventId`                                                     | `actionUrl`             |
| -------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------- | ----------------------- |
| Advisor assigned (REQ-14)  | `assignAdvisorToAdvisingStudent`, in the existing assignment transaction                       | The newly assigned advisor only                           | `advising.student-assigned`      | `accounts:advisor-assignment:<studentUserId>:<advisorId>:<n>` | `/advising`             |
| Request submitted (REQ-40) | `createSlotChangeRequest` dependency, in the existing offering-term transaction                | The requesting student's current, active assigned advisor | `requests.slot-change-submitted` | `requests:slot-change:<requestId>:submitted`                  | `/slot-change-requests` |
| Request withdrawn (REQ-42) | `withdrawPendingSlotChangeRequest` dependency, in a new transaction with the conditional write | The requesting student's current, active assigned advisor | `requests.slot-change-withdrawn` | `requests:slot-change:<requestId>:withdrawn`                  | `/slot-change-requests` |

- `<n>` is the length of the student's advisor history after the assignment. Returning
  a student to an earlier advisor is a new event, so it produces a new notice.
- Assigning a student to the advisor they already have changes nothing and sends nothing.
  The previous advisor is not notified of a reassignment; the workbook does not ask for it.
- A student without an assigned advisor produces no slot-change notice. Neither does a
  student whose assigned advisor was removed or deactivated. The recipient is read inside
  the request transaction, so it is the advisor assigned at submission or withdrawal.
- Withdrawal repeats the `Pending` and owner checks in its conditional write. If a review
  decision or another withdrawal wins, this withdrawal fails with 409 and sends nothing.
  Of several concurrent withdrawals, exactly one succeeds and sends a notice.
- Titles name the course code. Bodies name the student, their student ID, the component,
  group and weekly slot, for example: "Mohamed Salah (64-10002) requested a change to
  their DMET 501 tutorial, group 1, Sunday 08:30–10:30 slot."
- The advisor slot-change page has no per-request deep link, so slot-change notices open
  the scoped request list. The assignment notice opens the advisor's student list.
- Notice builders and the recipient lookup are in `accounts/req119-notifications.ts` and
  `requests/req119-notifications.ts`.

### REQ-119 demo data

`pnpm demo:init` calls `initDemoReq119Notifications` (`notifications/demo-req119.ts`)
after the other demo seeds. It uses the live builders and services, so seeded notices
match live ones:

1. An assignment notice for each tagged demo advising student, sent to that student's
   demo advisor, with the `eventId` a live assignment would have used.
2. A withdrawn example. Mohamed Salah (`chronos.advising-student`) submits and then
   withdraws a tutorial slot-change request through the REQ-40 and REQ-42 services. The
   request's preference note is "Demo REQ-119: example request withdrawn by the student."
3. Submitted (and withdrawn) notices for demo slot-change requests that have no REQ-119
   notice yet, such as the REQ-47 requests in a database seeded before REQ-119. On a
   fresh database, REQ-40 sends those notices when the requests are created.

After a fresh `demo:init`, Dr. Nadia Hassan (`chronos.advisor@guc.edu.eg`) has seven
unread REQ-119 notices: assignments of Mohamed Salah, Ahmed Tarek and Salma Req47 Demo,
two submitted requests from Salma Req47 Demo, and Mohamed Salah's submitted and withdrawn
example. Each other demo advisor has assignment notices for their own students only.

Reruns do not duplicate notices, change their read state or create another example
request. `pnpm demo:delete` removes REQ-119 notices from tagged demo inboxes and the
withdrawn example request before it removes the profiles and accounts. Other users'
notices are kept.

### REQ-119 live walkthrough

All demo accounts use the local `SEED_USER_PASSWORD`.

1. **Assignment.** Sign in as the coordinator, Dr. Karim Mostafa
   (`chronos.coordinator@guc.edu.eg`). Open **Roster**, select Youssef Ali (64-10004,
   assigned to Dr. Manal Youssef), choose Dr. Nadia Hassan under **Assign or reassign
   advisor**, and save. Dr. Nadia Hassan receives "New advising student assigned".
   Dr. Manal Youssef receives nothing. Assigning another advisor notifies only that advisor.
2. **Submission.** Sign in as Mohamed Salah (`chronos.advising-student@student.guc.edu.eg`).
   His schedule is Ready for Student Review and the advising deadline is 31 January 2027,
   23:59:59 Cairo time. Open **Schedule**, select a course, choose **Request Change** on
   one of its slots, and submit. Dr. Nadia Hassan receives "Slot-change request submitted
   for <course>".
3. **Withdrawal.** On the same page, choose **Withdraw** on that Pending request. Dr. Nadia
   Hassan receives "Slot-change request withdrawn for <course>". The request can no longer
   be withdrawn, and no further notice is sent.
4. Sign in as Dr. Nadia Hassan (`chronos.advisor@guc.edu.eg`) and open **Notifications**.
   No other demo advisor receives these notices.

### REQ-119 tests

- `accounts/req119-advisor-assignment-notifications.test.ts`: notice content, the single
  new-advisor recipient, no notice for same-advisor, 404 or 409 assignments, and error
  propagation.
- `accounts/req119-advisor-assignment.integration.test.ts`: assignment history and
  `eventId` values, concurrent assignments and rollback when publishing fails.
- `requests/req119-slot-change-notifications.test.ts`: notice builders and recipient selection.
- `requests/req119-slot-change-notifications.integration.test.ts`: submission and withdrawal
  notices; no notice without an advisor, for a removed advisor, for rejected submissions, or
  for non-pending or foreign withdrawals; withdrawal racing a review; and rollback when
  publishing fails.
- `infrastructure/req119-demo.integration.test.ts`: seeded examples, live triggers with
  the demo accounts, idempotent reruns and cleanup, in an isolated `chronos_demo_test_*`
  database.
