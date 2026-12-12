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
must not send email inside a workflow transaction. Email delivery workers and the
event producers for later requirements are not part of requirement 5. Advising
deadline reminders (REQ-121) are sent by the in-app worker described in the REQ-121
section. Unknown channels fail before any delivery is queued.

When publishing across multiple recipients/channels, the caller must supply a
transaction if atomic delivery is needed. MongoDB operations within a session
run sequentially. Duplicate-key errors in a transaction propagate to its owner
because MongoDB aborts that transaction; the owner must retry the complete domain
transaction. Existing SMTP password recovery remains separate from this adapter.

## Demo data and verification

`pnpm demo:init` provisions academic profiles and weekly schedules for the tagged advising
student accounts (`advising-student` through `advising-student-18` in `demo-fixtures.ts`) and
one welcome notification for each tagged demo account. It
fills missing demo profiles and skips existing academic data; running it again
does not duplicate or unread an existing welcome notification. `demo:delete`
removes the initialized profiles and the seeded account inboxes before removing
the accounts. Unrelated users and their inboxes are preserved. See the
[account reference](account-reference.md) for the current roster.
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

## Notifications across roles (REQ-117, REQ-119, REQ-120)

The three producers share one publisher and the same rules: each notice is published in the
transaction of the action it reports, recipients come from that action's records, and event
IDs are stable per occurrence. One workflow therefore notifies each role at its own step:

| Workflow                  | Request step notifies                        | Decision step notifies                |
| ------------------------- | -------------------------------------------- | ------------------------------------- |
| Slot change (REQ-40/48)   | Assigned advisor (REQ-119), also on withdraw | Requesting student (REQ-117)          |
| Extra hours (REQ-83/87)   | Every active Coordinator (REQ-120)           | Request's student (REQ-117)           |
| Exit exam (REQ-108/109)   | Every active Coordinator (REQ-120)           | Request's student (REQ-117)           |
| Graduation plan (107/113) | Every active Coordinator (REQ-120)           | Student, on acceptance only (REQ-117) |
| Advisor assignment (14)   | New advisor (REQ-119)                        | —                                     |

`apps/api/src/infrastructure/notifications-cross-role.integration.test.ts` runs these steps
on the full demo data and asserts that each step adds notices only for the named role. After a
reassignment, later slot-change notices go to the new advisor, not the old one.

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

| Type                                | Trigger (route)                                                                                                                                                                                 | Recipient                   | Event ID                                                        | Link                  | State                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------- | --------------------- | --------------------- |
| `requests.swap-opened`              | Swap request created (`POST /requests/swap-requests`)                                                                                                                                           | Requester (normal)          | `requests:swap:<id>:opened`                                     | `/requests`           | Implemented           |
| `requests.swap-completed`           | Swap completed (`POST /requests/swap-requests/:id/complete`)                                                                                                                                    | Requester and completer     | `requests:swap:<id>:completed`                                  | `/requests`           | Implemented           |
| `requests.slot-change-decided`      | Slot change approved/rejected (`PATCH /requests/slot-change-requests/:id/review`)                                                                                                               | Requesting advising student | `requests:slot-change:<id>:decided`                             | `/schedule`           | Implemented           |
| `finance.extra-hours-decided`       | Coordinator decision (`POST /finance/extra-hours/:id/decision`)                                                                                                                                 | Request's student           | `finance:extra-hours:<id>:decided`                              | `/wallet`             | Implemented           |
| `finance.payment-succeeded`         | Wallet payment (`POST /finance/extra-hours/:id/pay`) or gateway payment confirmed by Stripe `checkout.session.completed` webhook                                                                | Request's student           | `finance:extra-hours:<id>:paid:<walletTxId or gatewayRef>`      | `/wallet`             | Implemented           |
| `finance.payment-failed`            | Stripe Checkout expired or failed (`checkout.session.expired`, `checkout.session.async_payment_failed` webhooks), or cancelled by the student (`POST /finance/extra-hours/:id/cancel-checkout`) | Request's student           | `finance:extra-hours:<id>:payment-<failed\|cancelled>:<n>`      | `/wallet`             | Implemented           |
| `finance.deferred-charge-created`   | Deferral confirmed (`POST /finance/extra-hours/:id/defer`)                                                                                                                                      | Request's student           | `finance:extra-hours:<id>:deferred`                             | `/wallet`             | Implemented           |
| `graduation.plan-accepted`          | Plan accepted (`POST /graduation/plans/:planId/decision`)                                                                                                                                       | Plan's student              | `graduation:plan:<id>:accepted`                                 | `/my-graduation-plan` | Implemented           |
| `graduation.exit-exam-decided`      | Exit exam approved/rejected (`POST /graduation/students/:id/exit-exam-requests/:id/decision`)                                                                                                   | Request's student           | `graduation:exit-exam:<id>:decided`                             | `/my-graduation-plan` | Implemented           |
| `schedules.ready-for-review`        | Schedule marked Ready for Student Review (`POST /api/schedules/students/:studentId/review-ready`)                                                                                               | Schedule's advising student | `schedules:<scheduleId>:ready-for-review:<revision>`            | `/schedule`           | Implemented — REQ-80  |
| `schedules.processed`               | Schedule processed (`POST /api/schedules/students/:studentId/process`)                                                                                                                          | Schedule's advising student | `schedules:<scheduleId>:processed:<revision>`                   | `/schedule`           | Implemented — REQ-81  |
| `schedules.reopened`                | Schedule reopened with a reason                                                                                                                                                                 | Schedule's advising student | `schedules:<scheduleId>:reopened:<revision>`                    | `/schedule`           | Implemented — REQ-82  |
| `finance.refund-issued`             | Paid amount refunded to the wallet                                                                                                                                                              | Request's student           | `finance:extra-hours:<id>:refunded:<refundTxId>`                | `/wallet`             | Implemented — REQ-102 |
| `finance.deferred-charge-cancelled` | Unpaid deferred charge cancelled                                                                                                                                                                | Request's student           | `finance:extra-hours:<id>:deferred-charge-cancelled:<chargeId>` | `/wallet`             | Implemented — REQ-102 |

REQ-80 publishes `notifyScheduleReadyForReview` with the workflow action in one transaction;
its replica-set tests verify the student recipient and rollback on publish failure. The
`notifyScheduleProcessed` now publishes REQ-81's final-schedule notice in the same transaction
as the processing history. Its replica-set rollback and recipient verification remain pending
locally without `MONGODB_TEST_URI`. REQ-82 publishes `notifyScheduleReopened` with its
reason and workflow history in the same transaction; replica-set verification remains pending
locally without `MONGODB_TEST_URI`.
Finance refund/cancellation events are published by REQ-102 with the corresponding reversal transaction; its seven
replica-set rollback and idempotency cases passed on 16 November 2026 against the local `rs0`
replica set. Schedule helpers skip standard schedules.

### Decisions

- **Rejected graduation plans are not sent.** REQ-114 makes a plan visible to the student
  only after acceptance, and REQ-113 returns a rejected plan privately to its Advisor.
- **Ready for Student Review.** REQ-80 validates the current draft and atomically writes the
  `ready-for-student-review` workflow action and student notification. An approved slot change
  can also re-stamp an already-released schedule at its new revision; that update is covered
  by its slot-change decision notification and does not send a second ready notice.
- **Processing.** REQ-81 publishes one revision-specific final-schedule notification in the
  transaction that records the `processed` workflow action. Slot-change requests and unresolved
  extra-hours approvals/payment choices block that transition.
- **Swap cleanup is silent.** Completing a swap withdraws the participants' other Open
  requests in the same transaction. Withdrawal is not a REQ-117 event, so it sends nothing.
- **Gateway failures** are notified only when Stripe reports the Checkout Session expired or
  failed, or the student cancels it; each recorded attempt has its own event ID. A 502 or 503
  from creating the Checkout Session (`POST .../pay`) records no attempt and sends nothing; the
  request stays awaiting a payment choice and the error shows on the page.

### Demo walkthrough

`pnpm demo:init` (`apps/api/src/domains/notifications/demo-req117.ts`) adds:

- One example per implemented type, built by the producers' builders and marked
  "(Demo example notification.)": swap examples for Mina Youssef
  (`chronos.normal-student-2@student.guc.edu.eg`), all others for Farida Mahmoud
  (`chronos.advising-student-7@student.guc.edu.eg`). Event IDs start `chronos-demo-req117-v1-`.
- Live fixtures, each created once and never recreated after it is acted on:
  an Open swap request by Omar Ahmed (group 1 → 2, through the REQ-35 service, so Omar has a
  real "swap request is open" notification); a pending extra-hours request and a submitted
  graduation plan for Adam Sherif (`advising-student-9`). Adam's extra-hours request goes
  through the REQ-83 service, so it also gives the Coordinator one live REQ-120 notice. The
  live exit-exam decision reuses REQ-120's pending CSEN 603 request for Hana Khaled
  (`advising-student-8`, `64-10009`); REQ-117 seeds none of its own, so Dina Hossam stays
  free for REQ-120's live exit-exam request. Existing seeds supply Salma's two pending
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
6. `coordinator`: open Hana Khaled's (`64-10009`) graduation plan and decide her pending
   CSEN 603 exit-exam request; Hana receives it on `/my-graduation-plan`. Do REQ-120's live
   steps first if you want its seeded example notice to point at a still-pending request.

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

| Event                      | Producer and transaction                                                                       | Recipient                                                 | `type`                           | `eventId`                                                     | `actionUrl`                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------- | ------------------------------------------- |
| Advisor assigned (REQ-14)  | `assignAdvisorToAdvisingStudent`, in the existing assignment transaction                       | The newly assigned advisor only                           | `advising.student-assigned`      | `accounts:advisor-assignment:<studentUserId>:<advisorId>:<n>` | `/advising`                                 |
| Request submitted (REQ-40) | `createSlotChangeRequest` dependency, in the existing offering-term transaction                | The requesting student's current, active assigned advisor | `requests.slot-change-submitted` | `requests:slot-change:<requestId>:submitted`                  | `/slot-change-requests?request=<requestId>` |
| Request withdrawn (REQ-42) | `withdrawPendingSlotChangeRequest` dependency, in a new transaction with the conditional write | The requesting student's current, active assigned advisor | `requests.slot-change-withdrawn` | `requests:slot-change:<requestId>:withdrawn`                  | `/slot-change-requests?request=<requestId>` |

Slot-change notices link to the request itself. The staff page opens that request's details on
load; the link carries only the request ID. An unknown or out-of-scope ID shows the API message
in the panel. Closing the panel removes the parameter. Notices already stored keep the old list
link.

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

`pnpm demo:delete` also removes every slot-change request of the comparison demo student
(advising-student-11) before its profile is removed.

`pnpm demo:init` calls `initDemoReq119Notifications` (`notifications/demo-req119.ts`)
after the other demo seeds. It uses the live builders and services, so seeded notices
match live ones:

1. An assignment notice for each tagged demo advising student, sent to that student's
   demo advisor, with the `eventId` a live assignment would have used.
2. A withdrawn example. Salma Nasser (`chronos.advising-student-11`) submits and then
   withdraws a CSEN 501 tutorial slot-change request through the REQ-40 and REQ-42 services.
   The request's preference note is "Demo REQ-119: example request withdrawn by the student."
3. Submitted (and withdrawn) notices for demo slot-change requests that have no REQ-119
   notice yet, such as the REQ-47 requests in a database seeded before REQ-119. On a
   fresh database, REQ-40 sends those notices when the requests are created.

After a fresh `demo:init`, Dr. Nadia Hassan (`chronos.advisor@guc.edu.eg`) has seven
unread REQ-119 notices: assignments of Mohamed Salah, Ahmed Tarek and Salma Nasser,
two submitted requests from Salma Nasser, and Salma's submitted and withdrawn example.
Each other demo advisor has assignment notices for their own students only.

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
2. **Submission.** Sign in as Salma Nasser
   (`chronos.advising-student-11@student.guc.edu.eg`). Her schedule is Ready for Student
   Review and the advising deadline is 31 January 2027,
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

## REQ-120: Coordinator notifications

[Requirement 120](../.agent/requirements/requirements.md#requirement-120): a Coordinator
receives an in-app notification when a graduation plan is submitted, or when an exit-exam,
mandatory-course removal, extra-hours or financial-reversal request requires action.

### Events

Each producer publishes in the **same MongoDB transaction** as the write it reports. If the
write fails or a publish throws, the transaction aborts, so there is no request without its
notices and no notice without its request. A transient transaction error retries the whole
callback with the same occurrence ID.

| Trigger                                                                                                | Type                                                                                                                                        | Event ID                                                | Action link                                              |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------- |
| REQ-107 submit plan, `POST /api/graduation/plans/{planId}/submit`                                      | `graduation.plan-submitted`                                                                                                                 | `graduation:plan:<planId>:submitted:<submittedAt ms>`   | `/graduation-plan?student=<id>`                          |
| REQ-108 exit exam, `POST /api/graduation/students/{id}/exit-exam-requests`                             | `graduation.exit-exam-requested`                                                                                                            | `graduation:exit-exam:<requestId>:submitted`            | `/graduation-plan?student=<id>`                          |
| REQ-64 removal, `POST /api/advising/students/{id}/mandatory-course-removal-requests`                   | `advising.mandatory-removal-requested`                                                                                                      | `advising:mandatory-removal:<requestId>:submitted`      | `/mandatory-course-removal-requests?request=<requestId>` |
| REQ-83 extra hours, `POST /api/finance/extra-hours`                                                    | `finance.extra-hours-requested`                                                                                                             | `finance:extra-hours:<requestId>:submitted`             | `/extra-hours`                                           |
| Financial reversal requested (`finance.reversal-requested`), REQ-96 Advisor cancellation request       | `requestExtraHoursReversal` in `finance/extra-hours-reversal-request.ts`, same transaction as the conditional claim (`reversalRequestedAt`) | `finance:reversal:<requestId>:requested`                | `/extra-hours/financial-records/<requestId>`             |
| REQ-96 decline, `POST /api/finance/extra-hours/financial-records/{requestId}/reversal-request/decline` | `finance.reversal-declined` (requesting Advisor only)                                                                                       | `finance:reversal:<requestId>:declined:<declinedAt ms>` | `/extra-hours`                                           |

The Advisor cancellation request is a design decision, not a workbook row: REQ-96 says approved
requests "use the cancellation or refund flow", and no workbook row defines who creates that
request. The Advisor's request does not change the status, which stays `paid` or `deferred` until
the Coordinator's REQ-102 reversal sets `cancelled`. Every active Coordinator is notified once.
The Coordinator's reversal sends no notice. A Coordinator or Administrator can decline a pending
request with `POST /api/finance/extra-hours/financial-records/{requestId}/reversal-request/decline`.
That clears the pending request, records the decline, and lets the Advisor ask again. It reverses
nothing. The requesting Advisor gets one `finance.reversal-declined` notice in the same transaction
(event ID `finance:reversal:<requestId>:declined:<declinedAt ms>`, link `/extra-hours`).

`awaitingReversal=true` on `GET /api/finance/extra-hours/financial-records` limits results to
records whose cancellation request still awaits Coordinator reversal.

Producers: [graduation](../apps/api/src/domains/graduation/req120-notifications.ts),
[advising](../apps/api/src/domains/advising/req120-notifications.ts) and
[finance](../apps/api/src/domains/finance/req120-notifications.ts). The REQ-102 student refund/cancellation notices are implemented. A separate notice for a student cancellation request awaiting Coordinator action remains unavailable because REQ-102 performs the reversal directly. The REQ-120 section of
[the Sprint 2 follow-ups](../.agent/follow-ups/sprint2-integration.md) records where its
producer belongs.

Bodies are plain text naming the advisor, the student (name and student ID) and the course
codes, credit hours or cost. For example: "Dr. Nadia Hassan submitted a graduation plan for
Ahmed Tarek (64-10007): 2 terms, 40 credit hours. Accept or reject the plan."

- **Plan submission** is a conditional write: only the creating Advisor, only from `draft` or
  `rejected`. Two concurrent submissions produce one submitted plan and one notice per
  Coordinator. A second submission returns 400 and publishes nothing. When the Coordinator
  rejects a plan and the Advisor resubmits it, the new `submittedAt` makes it a new
  occurrence, so the Coordinator is notified again.
- **Requests** are notified once per request ID. Validation failures, probation blocks,
  forbidden callers and duplicate pending removal requests fail before the transaction
  commits and publish nothing.
- **Action links.** The Coordinator decides plans and exit-exam requests on the student's
  graduation plan page (REQ-109, REQ-113), and extra-hours requests on `/extra-hours` after a
  student-ID search (REQ-85, REQ-87). Mandatory-course removal notices open the Coordinator
  decision page at `/mandatory-course-removal-requests?request=<requestId>`, which selects that
  request for approval or rejection (REQ-69). `finance.reversal-requested` links to
  `/extra-hours/financial-records/<requestId>`, where the Coordinator reverses the request.

### Recipient rule

[`findActiveCoordinatorUserIds`](../apps/api/src/domains/accounts/req120-coordinator-recipients.ts)
selects every account with `role: "coordinator"` and `active: true`, read inside the
producer's transaction. The workbook has one Coordinator role responsible for all these
decisions and no coordinator-per-student assignment, so every active Coordinator is a
responsible recipient. `active: true` matches the sign-in rule: an account without an
explicit active flag cannot sign in and is not notified. Advisors, students,
administrators and inactive coordinators receive nothing. When no Coordinator is active,
the action still succeeds and publishes nothing.

### Demo data and walkthrough

`pnpm demo:init` ([`demo-req120.ts`](../apps/api/src/domains/notifications/demo-req120.ts))
seeds real pending records and one example notice per implemented type. The examples are
built by the producers' builders and go to the demo Coordinator only:

| Example notice                            | Record it describes (tagged `chronos-auth-demo-v1`)                      |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| Graduation plan submitted                 | Ahmed Tarek (64-10007): complete plan, status Submitted                  |
| Exit-exam request needs a decision        | Hana Khaled (64-10009): pending CSEN 603 exit exam; failed record seeded |
| Mandatory-course removal needs a decision | Mohamed Salah (64-10002): existing pending CSEN 401 removal              |
| Extra-hours request needs a decision      | Hana Khaled: pending request for one course, quoted by the REQ-83 rules  |

The examples use fixed `chronos-demo-req120-v1-*` event IDs, so reruns do not duplicate them
or reset read state. `demo:init` also seeds a complete **draft** plan for Salma Nasser
(64-10012) to submit live. Seeded plans are created through the REQ-103 service and pass the
validation a submission re-runs. Mariam El-Sayed starts with an accepted plan.
Farida Mahmoud has a second pending exit exam. Mariam Samir and Rana Nabil
provide approved and rejected exit-exam history. See the
[Advising Students roster](account-reference.md#advising-students).

`pnpm demo:delete` removes those seeded plans, the exit-exam and extra-hours requests and the
failed record, plus every REQ-120 notification in the demo Coordinator's inbox (seeded or
produced live), before it deletes the demo accounts. Other users and their notifications are
preserved. The [reset instructions](feature-walkthrough.md#reset-the-local-data)
cover local activity owned by the seeded accounts.

Live walkthrough, using the demo password from `SEED_USER_PASSWORD`:

1. Sign in as `chronos.coordinator@guc.edu.eg`. The inbox shows the four examples. Their links
   open Ahmed Tarek's submitted plan, Hana Khaled's plan page with the pending exit exam,
   Pending work and Extra hours (search `64-10009`).
2. **Plan submitted.** Sign in as `chronos.advisor@guc.edu.eg` (Dr. Nadia Hassan). Open
   Advisees, select Salma Nasser, choose Graduation plan and submit the draft. The
   Coordinator receives "Graduation plan submitted".
3. **Exit exam.** Sign in as `chronos.advisor-5@guc.edu.eg` (Dr. Tamer Ibrahim). Open Dina
   Hossam's graduation plan, remove the Spring row so Spring-only CSEN 603 cannot be placed,
   then request an exit exam for CSEN 603. The Coordinator receives "Exit-exam request needs
   a decision".
4. **Mandatory-course removal.** REQ-64 has no page yet. As `chronos.advisor-5@guc.edu.eg`,
   run this in the browser console on the Chronos tab:

   ```js
   const students = await (await fetch("/api/advising/students")).json();
   const dina = students.find((student) => student.fullName === "Dina Hossam");
   await fetch(`/api/advising/students/${dina.id}/mandatory-course-removal-requests`, {
     method: "POST",
     headers: { "content-type": "application/json" },
     body: JSON.stringify({ courseCode: "CSEN 603", reason: "first-makeup" }),
   }).then((response) => response.status); // 201
   ```

   The Coordinator receives "Mandatory-course removal needs a decision".

5. **Extra hours.** As `chronos.advisor@guc.edu.eg`, open Advisees, select Ahmed Tarek (good
   standing, 28 of 33 hours) and request extra credit hours for a course of at most 5 hours.
   The Coordinator receives "Extra-hours request needs a decision".
6. The advisors and students involved have no REQ-120 notifications.

Automated coverage: replica-set integration tests beside each producer
(`req120-coordinator-notifications.integration.test.ts` in `graduation`, `advising` and
`finance`); the demo acceptance test
[`req120-demo.integration.test.ts`](../apps/api/src/domains/notifications/req120-demo.integration.test.ts),
which performs steps 1–6 through the HTTP routes against an isolated `chronos_demo_test_*`
database; and the builder unit test
[`req120-notification-builders.test.ts`](../apps/api/src/domains/notifications/req120-notification-builders.test.ts).

## REQ-118: Probation warning email

The warning goes to the advising student's GUC email once, when the second consecutive
regular-semester probation standing is recorded. Summer is skipped when checking
consecutiveness, and an unrecorded regular semester breaks a run. The warning is tied to the
second term of the run, so recording order does not matter. A third or later consecutive
probation term queues nothing. Each term has one outbox row, so retries never duplicate it.
Delivery uses the probation outbox worker. Demo: `accounts/demo-probation.ts`, advising
students Rania Sobhy, Karim Fawzy and Dalia Fathy.

Known limits: a warning already claimed by the worker can still send if its pending row is
deleted in a race, and a warning already marked sent cannot be recalled if an earlier semester
is recorded later.

## REQ-121: Advising deadline reminders

The worker in `notifications/deadline-reminders.ts` runs at start and every 60 seconds. It
reminds each open advising schedule (reopened counts as open) once per deadline value, for
terms whose advising deadline is within the next 24 hours. Recipients are the assigned Advisor
(while membership is active) and every active Coordinator. Type `advising.deadline-reminder`,
event ID `advising-deadline:<scheduleId>:<deadline ISO>`, link `/roster`. There is no email or
SMS channel. Demo: `chronos.advising-student-18@student.guc.edu.eg` is assigned to Dr. Nadia
Hassan in the "Summer 2026/2027 advising reminder demo" term, whose advising deadline is seed
time + 12 hours. The reminder appears after the server runs inside that window.
