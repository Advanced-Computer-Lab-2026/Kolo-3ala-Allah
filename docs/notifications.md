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

## REQ-120: Coordinator notifications

[Requirement 120](../.agent/requirements/requirements.md#requirement-120): a Coordinator
receives an in-app notification when a graduation plan is submitted, or when an exit-exam,
mandatory-course removal, extra-hours or financial-reversal request requires action.

### Events

Each producer publishes in the **same MongoDB transaction** as the write it reports. If the
write fails or a publish throws, the transaction aborts, so there is no request without its
notices and no notice without its request. A transient transaction error retries the whole
callback with the same occurrence ID.

| Trigger                                                                              | Type                                   | Event ID                                              | Action link                     |
| ------------------------------------------------------------------------------------ | -------------------------------------- | ----------------------------------------------------- | ------------------------------- |
| REQ-107 submit plan, `POST /api/graduation/plans/{planId}/submit`                    | `graduation.plan-submitted`            | `graduation:plan:<planId>:submitted:<submittedAt ms>` | `/graduation-plan?student=<id>` |
| REQ-108 exit exam, `POST /api/graduation/students/{id}/exit-exam-requests`           | `graduation.exit-exam-requested`       | `graduation:exit-exam:<requestId>:submitted`          | `/graduation-plan?student=<id>` |
| REQ-64 removal, `POST /api/advising/students/{id}/mandatory-course-removal-requests` | `advising.mandatory-removal-requested` | `advising:mandatory-removal:<requestId>:submitted`    | `/pending-work`                 |
| REQ-83 extra hours, `POST /api/finance/extra-hours`                                  | `finance.extra-hours-requested`        | `finance:extra-hours:<requestId>:submitted`           | `/extra-hours`                  |
| REQ-102 financial reversal                                                           | Not produced                           | —                                                     | —                               |

Producers: [graduation](../apps/api/src/domains/graduation/req120-notifications.ts),
[advising](../apps/api/src/domains/advising/req120-notifications.ts) and
[finance](../apps/api/src/domains/finance/req120-notifications.ts). Financial reversal is
not reachable on `main`: there is no cancelled or withdrawn extra-hours request state and no
REQ-96/REQ-102 workflow. The REQ-120 section of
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
  student-ID search (REQ-85, REQ-87). No page decides mandatory-course removals yet (REQ-69
  is API-only), so that notice links to `/pending-work`, which lists pending removals.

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
or reset read state. `demo:init` also seeds a complete **draft** plan for Salma Req47 Demo
(64-10012) to submit live. Seeded plans are created through the REQ-103 service and pass the
validation a submission re-runs.

`pnpm demo:delete` removes those seeded plans, the exit-exam and extra-hours requests and the
failed record, plus every REQ-120 notification in the demo Coordinator's inbox (seeded or
produced live), before it deletes the demo accounts. Other users and their notifications are
untouched. Records that demo actors create live carry no seed tag and remain, as for other
workflows.

Live walkthrough, using the demo password from `SEED_USER_PASSWORD`:

1. Sign in as `chronos.coordinator@guc.edu.eg`. The inbox shows the four examples. Their links
   open Ahmed Tarek's submitted plan, Hana Khaled's plan page with the pending exit exam,
   Pending work and Extra hours (search `64-10009`).
2. **Plan submitted.** Sign in as `chronos.advisor@guc.edu.eg` (Dr. Nadia Hassan). Open
   Advisees, select Salma Req47 Demo, choose Graduation plan and submit the draft. The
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
