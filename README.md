# Chronos

Chronos is a university schedule management system built with the MERN stack for
the German University in Cairo's Advanced Computer Lab course (CSEN 704 /
DMET 706). It covers the scheduling work of five roles: Normal Students,
Advising Students, Advisors, Coordinators and Administrators. Students see their
timetable, transcript, wallet and requests; staff build advising schedules,
review requests and manage the catalogue, terms and offerings.

## Motivation

At GUC, most students follow a fixed group schedule, but students who are
behind, on probation or close to graduating need an individual schedule built
by an advisor. That process involves prerequisites, mandatory repeats, credit
hour limits, seat capacity, deadlines and fees, and it is usually handled
through spreadsheets and email. Chronos puts those steps in one place: each role
sees only the work it is responsible for, the backend enforces the academic
rules, and every schedule change is recorded.

## Build Status

The project is under active development for Sprint 2. All 128 workbook
requirements have code on `main`, but the items below are incomplete,
unverified or known to be wrong.

**Known issues and incomplete work**

- **Pending-work status column (REQ-122).** The status shown for a student is
  the last stored workflow action. Slot-change submissions, extra-hours
  requests and payment choices do not yet write their own workflow actions, so
  a student with an open request can still show `draft`. The blocking step is
  read from the open requests directly as a workaround.
- **Pending-work coverage (REQ-122).** Submitted graduation plans and exit-exam
  requests awaiting a Coordinator decision do not appear on the pending-work
  dashboard.
- **Extra-hours eligibility history (REQ-84).** Requests created before the
  eligibility snapshot was added show eligibility as "not recorded"; that data
  was never stored and cannot be rebuilt.
- **Email delivery.** Password-reset OTPs (REQ-2) and advisor membership emails
  (REQ-13) have only been tested against Mailpit and an SMTP connection check,
  not a real inbox.
- **Stripe and Google Calendar.** Stripe Checkout (REQ-91/93) runs in test mode
  only and needs the Stripe CLI to forward webhooks locally. Google Calendar sync
  (REQ-116) needs your own Google Cloud OAuth client; first-time consent and
  real event sync have not been verified end to end.
- **Single-node transactions.** Schedule, seat and payment changes use MongoDB
  transactions, so the API needs a replica set. A standalone `mongod` will fail
  on those workflows.
- **Lint warnings and noisy tests.** Web component tests print
  `localhost:3000` connection-refused messages; Mongoose prints a deprecation
  warning. Neither fails the run.

**Verification limits**

- Screenshots were refreshed on 25 November 2026 at desktop width only.
  The draft builder, slot-change, extra-hours and schedule-history pages
  were not recaptured because the local session kept expiring during
  automated capture.
- Browser checks have been done in headless Chromium at 320, 390, 768 and
  1440 px widths for some pages only. Real phones, screen readers and 200%
  browser zoom have not been tested.
- Database integration tests (about 300) are skipped unless
  `MONGODB_TEST_URI` points to a replica set. See [Tests](#tests).

**Latest local test run**

25 November 2026, Windows 11, Node.js 22.23.1, `pnpm test:all`, no
`MONGODB_TEST_URI` set (integration tests skipped).
Result: exit code 0. API: 1,649 passed, 301 skipped (134 files run, 55
integration files skipped). Web: 495 passed (67 files). Format, lint, type
checks and builds were not part of this run.

GitHub Actions runs `pnpm check` with a MongoDB replica set on every pull
request ([workflow](.github/workflows/check.yml)). This local run is separate
from CI.

## Code Style

- **Language.** TypeScript everywhere, ES modules, strict type checking.
- **Naming.**
  - `camelCase` for variables, functions and hooks: `getOwnWallet`,
    `isBeforeTermDeadline`, `useCairoClock`.
  - `PascalCase` for React components, Mongoose models and types:
    `WalletPage`, `SwapRequest`, `WalletSummary`.
  - `PascalCase.tsx` for page and component files; `kebab-case.ts` for services
    and helpers (`academic-history-service.ts`).
  - Tests sit next to the code they test: `*.test.ts`, `*.test.tsx`, and
    `*.integration.test.ts` for tests that need MongoDB.
  - Requirement-specific tests are prefixed with the requirement number, for
    example `req39-withdraw-swap-request.test.ts`.
- **Formatting and linting.** [Oxfmt](https://oxc.rs/) (two-space indent,
  double quotes, semicolons) and [Oxlint](https://oxc.rs/). Run `pnpm format`
  rather than formatting by hand; `pnpm check` fails on unformatted files.
- **Structure.** Code is grouped by business area, with the same name on both
  sides ([architecture](docs/architecture.md)):
  - API: `apps/api/src/domains/<area>/` with `routes.ts` (HTTP and
    permission checks), `contract.ts` (Zod schemas and OpenAPI), `service.ts`
    (academic rules and transactions) and `model.ts` (Mongoose).
  - Web: `apps/web/src/pages/<area>/` with the page, its components and its
    TanStack Query hooks. Shared UI lives in `apps/web/src/shared/ui/`.
- **API contract.** Zod schemas and route declarations are the source of truth.
  `pnpm api:generate` produces `apps/api/openapi.json` and the web client's
  types. Generated files are never edited by hand.
- **Backend rules.** Role checks and academic rules run on the server, not in
  the UI. Operations that touch several records (seats, schedules, wallet)
  use a MongoDB transaction or a conditional write so they cannot half-complete.
- **Time.** Timestamps are stored as UTC. Deadlines and weekly slots are
  interpreted in `Africa/Cairo`.
- **Styling.** Tailwind CSS 4 utility classes only, using the theme in
  `apps/web/src/style.css` and shared class groups in
  `apps/web/src/shared/ui/styles.ts`. No page-specific stylesheets. Motion
  timings are documented in [docs/ui-motion.md](docs/ui-motion.md).

## Screenshots

Captured on 25 November 2026 from the running app (`feat/liveliness`) at
1440 × 900, using the fictional demo data from `pnpm demo:init`.

**1. Sign in** — `/login`, all roles (REQ-1, REQ-2).

![Sign-in page with GUC email and password fields and a forgot-password link](docs/screenshots/2026-11-25-01-sign-in.jpg)

**2. Home** — `/`, Advising Student (REQ-4, REQ-5).

![Advising student home with today's schedule, profile summary and an unread notification](docs/screenshots/2026-11-25-02-advising-student-home.jpg)

**3. Academic transcript** — `/transcript`, Advising Student (REQ-55, REQ-56).

![Transcript for 2025/2026 listing course attempts and makeup results, with a PDF download button](docs/screenshots/2026-11-25-03-transcript.jpg)

**4. Wallet** — `/wallet`, Advising Student (REQ-88, REQ-89, REQ-97).

![Wallet page with EGP balance, extra-hours sections and transaction history](docs/screenshots/2026-11-25-04-wallet.jpg)

**5. Weekly timetable** — `/timetable`, Normal Student (REQ-31, REQ-49).

![Processed weekly timetable with CSV and PDF export buttons and a weekly calendar grid](docs/screenshots/2026-11-25-05-weekly-timetable.jpg)

**6. Advising students** — `/advising`, Advisor (REQ-50–53).

![Advisor's searchable list of advising students with advisor, major, reason and status filters](docs/screenshots/2026-11-25-06-advising-students.jpg)

**7. Student roster** — `/roster`, Coordinator (REQ-6–9).

![Coordinator student list with search and eight filters, showing workflow status per student](docs/screenshots/2026-11-25-07-student-roster.jpg)

**8. Pending work** — `/pending-work`, Coordinator (REQ-122).

![Pending-work list grouped by student type, showing each student's blocking step and status](docs/screenshots/2026-11-25-08-pending-work.jpg)

**9. Course catalogue** — `/courses`, Administrator (REQ-18–21, REQ-128).

![Course catalogue table with type filters, CSV import and create-course actions](docs/screenshots/2026-11-25-09-course-catalogue.jpg)

**10. Course offerings** — `/offerings`, Administrator (REQ-22–27).

![Offerings page with term selector, duplicate-from-previous-term form and offering details](docs/screenshots/2026-11-25-10-course-offerings.jpg)

Older captures of other workflows (slot-change review, Google Calendar, draft
builder, phone layouts) are kept in [docs/screenshots](docs/screenshots/) and
may not match the current design.

## Tech/Framework Used

**MERN stack**

| Layer   | Technology                                                                     |
| ------- | ------------------------------------------------------------------------------ |
| MongoDB | MongoDB 8 (replica set `rs0`) with [Mongoose](https://mongoosejs.com/) 9       |
| Express | [Express](https://expressjs.com/) 5 REST API                                   |
| React   | [React](https://react.dev/) 19 with [React Router](https://reactrouter.com/) 8 |
| Node.js | Node.js 24 LTS, TypeScript                                                     |

**Other tools**

- [Better Auth](https://www.better-auth.com/) — email/password sessions and
  email OTP password reset.
- [Zod](https://zod.dev/) + [zod-to-openapi](https://github.com/asteasolutions/zod-to-openapi)
  — request validation and the OpenAPI contract;
  [openapi-typescript](https://openapi-ts.dev/) and
  [openapi-fetch](https://openapi-ts.dev/openapi-fetch/) generate a typed web
  client from it.
- [TanStack Query](https://tanstack.com/query) and
  [Zustand](https://zustand.docs.pmnd.rs/) — server and client state.
- [Tailwind CSS](https://tailwindcss.com/) 4 and [Vite](https://vite.dev/) 8.
- [Stripe Checkout](https://docs.stripe.com/payments/checkout) (test mode) —
  gateway payment for extra credit hours, called over HTTPS without the SDK.
- [Google Calendar API](https://developers.google.com/workspace/calendar)
  via `googleapis` — schedule sync.
- [Nodemailer](https://nodemailer.com/) and [Mailpit](https://mailpit.axllent.org/)
  — email sending and local email capture.
- [PDFKit](https://pdfkit.org/) — transcript and receipt PDFs.
- [Vitest](https://vitest.dev/), [Testing Library](https://testing-library.com/)
  and [Happy DOM](https://github.com/capricorn86/happy-dom) — tests.
- pnpm workspaces, Docker Compose, GitHub Actions.

## Features

Requirement numbers refer to the course workbook
([extracted copy](.agent/requirements/requirements.md)). Partial items are
listed under [Build Status](#build-status).

**All roles**

- Sign in with a GUC email, reset a password with an emailed OTP, sign out
  (REQ-1–3).
- View a role-specific profile and in-app notifications; mark them read
  (REQ-4, REQ-5).

**Normal Student**

- View the weekly timetable, registered courses and credit hours; download or
  print the processed schedule (REQ-31–33, REQ-49).
- Whole-schedule group swaps: see eligible groups, post a request, complete
  someone else's request, view and withdraw own requests (REQ-34–39).
- Receive notifications for open or completed group-based schedule swaps
  (REQ-117).
- Connect Google Calendar and sync the processed schedule (REQ-116).

**Advising Student**

- See the assigned advisor, academic history and transcripts by year, with PDF
  download (REQ-15, REQ-54–56).
- Submit ranked scheduling preferences before the advising deadline (REQ-57).
- Request a change to one lecture, tutorial or lab slot; view and withdraw
  requests (REQ-40–42).
- Wallet balance and history; view approved extra-hours costs and request
  status/decision history; pay now by wallet or Stripe test Checkout, or defer
  to the next installment; retry a failed payment; download a receipt or
  deferral confirmation (REQ-88–95, REQ-97).
- View an accepted graduation plan and exit-exam decisions (REQ-114, REQ-115).
- Receive notifications for schedule review, slot-change decisions, processing
  or reopening, extra-hours decisions, payments, deferrals, refunds,
  graduation-plan acceptance and exit-exam decisions (REQ-117).
- Probation warning email after two consecutive probation semesters (REQ-118).

**Advisor**

- List, search and filter advising students and open their details
  (REQ-50–53, REQ-59).
- Build an advising schedule: view the student's submitted scheduling
  preferences, create a draft, choose mandatory courses, add or remove eligible
  courses, assign, change and remove lecture/tutorial/lab groups, track credit
  hours, save incomplete drafts and see all validation issues (REQ-58,
  REQ-60–63, REQ-70–79).
- Mark a schedule Ready for Student Review, process it, and reopen it with a
  reason (REQ-80–82).
- Request removal of a mandatory course (REQ-64).
- Request extra credit hours, view request status/decision history, and
  withdraw a pending request (REQ-83, REQ-95, REQ-96).
- Review and decide slot-change requests (REQ-43–48).
- Create, update, delete and submit graduation plans; request exit exams
  (REQ-103–108).
- Receive membership emails, assignment notifications and advising-deadline
  reminders (REQ-13, REQ-119, REQ-121).

**Coordinator**

- Student list with search and filters (REQ-6–9).
- Add and remove advisors; assign advisors to advising students (REQ-11,
  REQ-12, REQ-14).
- Create and update standard schedule templates; assign normal students to
  groups (REQ-28–30).
- View submitted student preferences while updating drafts and decide
  mandatory-course removal, extra-hours (including status/decision history),
  exit-exam and graduation-plan requests, with search and filters (REQ-58,
  REQ-65–69, REQ-84–87, REQ-95, REQ-109–113).
- Receive notifications for submitted graduation plans and pending exit-exam,
  mandatory-course removal, extra-hours and financial-reversal requests
  (REQ-120).
- Pending-work dashboard (REQ-122) and schedule activity history with filters,
  search and CSV export (REQ-123–126).
- Extra-hours financial records: list, search, filter, details, refund or
  cancel, CSV export (REQ-98–102, REQ-127).

**Administrator**

- Activate or deactivate accounts (REQ-10).
- Create and update academic terms and their deadlines (REQ-16, REQ-17).
- Course catalogue CRUD and CSV import with a preview step (REQ-18–21,
  REQ-128).
- Course offerings: create, view, update, delete, publish, and duplicate from a
  previous term (REQ-22–27).
- Financial records and schedule history, shared with the Coordinator.

## Code Examples

Each snippet is copied from the current source; follow the link to see it in
context.

### 1. Protect a route with an active session

[`requireAuth`](apps/api/src/infrastructure/auth-middleware.ts) — every
protected route uses this middleware. It rejects missing sessions and
deactivated accounts, then passes the user to the handler.

```ts
export function requireAuth(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    try {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session || !canAuthenticate(session.user)) {
        res.status(401).json({ message: "Authentication required." });
        return;
      }
      res.locals.user = session.user;
      res.locals.authSessionId = session.session?.id;
      next();
    } catch (error) {
      next(error);
    }
  };
}
```

### 2. Check a role and validate input in a route

[Extra-hours withdraw route](apps/api/src/domains/finance/routes.ts) — the
role check and Zod validation happen on the server before the service runs.

```ts
router.post("/finance/extra-hours/:id/withdraw", async (req, res) => {
  if (res.locals.user.role !== "advisor") {
    res.status(403).json({ message: "Advisor access required." });
    return;
  }
  const parsed = withdrawExtraHoursParamsSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid extra-hours request identifier." });
    return;
  }
  res.json(await resolvedService.withdrawExtraHoursRequest(res.locals.user, parsed.data.id));
});
```

### 3. Enforce a term deadline

[`isBeforeTermDeadline` / `assertBeforeTermDeadline`](apps/api/src/domains/terms/service.ts)
— deadlines are compared as instants, so an action exactly at the deadline is
still allowed.

```ts
export function isBeforeTermDeadline(
  term: TermDeadlines,
  action: TermDeadlineAction,
  now: Date = new Date(),
) {
  return now.getTime() <= term[termDeadlineFields[action]].getTime();
}

export function assertBeforeTermDeadline(
  term: TermDeadlines,
  action: TermDeadlineAction,
  now: Date = new Date(),
) {
  if (!isBeforeTermDeadline(term, action, now)) throw new TermDeadlinePassedError(action);
}
```

### 4. Mark a notification read with a conditional write

[`markRead`](apps/api/src/domains/notifications/repository.ts) — the filter
includes the recipient, so a user can never mark someone else's notification,
and a second call keeps the original read time.

```ts
async markRead(userId, id, readAt) {
  const updated = await model
    .findOneAndUpdate(
      { _id: id, recipientUserId: userId, readAt: null },
      { $set: { readAt } },
      { returnDocument: "after" },
    )
    .lean();
  const record = updated ?? (await model.findOne({ _id: id, recipientUserId: userId }).lean());
  return record ? toView(record) : null;
},
```

### 5. Return only the caller's wallet

[`getOwnWallet`](apps/api/src/domains/finance/service.ts) — the route passes
the signed-in user's ID, so a student can only read their own balance and
transactions.

```ts
export async function getOwnWallet(userId: string): Promise<WalletSummary> {
  const [transactions, walletAccount] = await Promise.all([
    WalletTransaction.find({ userId }).sort({ occurredAt: -1, _id: -1 }).lean(),
    WalletAccount.findOne({ userId }).select("balance").lean(),
  ]);

  return {
    balance: walletAccount?.balance ?? transactions[0]?.resultingBalance ?? 0,
    currency: "EGP",
    transactions: transactions.map((transaction) => ({
      id: transaction._id.toString(),
      type: transaction.type,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt.toISOString(),
      related: transaction.related,
      resultingBalance: transaction.resultingBalance,
    })),
  };
}
```

### 6. Show dates in Cairo time on the client

[`formatCairoDate`](apps/web/src/shared/ui/labels.ts) — the API sends UTC
timestamps; the client always displays them in the university's time zone.

```ts
export function formatCairoDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions,
  locale = "en-GB",
) {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "Africa/Cairo",
  }).format(typeof value === "string" ? new Date(value) : value);
}
```

## Installation

**Requirements**

- Git
- Node.js 24 LTS
- pnpm 11.21.0 (`corepack enable` picks it up from `package.json`)
- Docker Desktop with Compose (provides MongoDB 8 as a replica set and Mailpit)

You do not need to install MongoDB, React or Express globally.

**1. Clone and install**

```powershell
git clone https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah.git
cd Kolo-3ala-Allah
pnpm install --frozen-lockfile
Copy-Item apps/api/.env.example apps/api/.env
```

**2. Configure `apps/api/.env`**

Generate a secret and put it in `BETTER_AUTH_SECRET`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variable                                                                                         | Default / purpose                                                        |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `PORT`                                                                                           | `4000`                                                                   |
| `BETTER_AUTH_SECRET`                                                                             | Random string, at least 32 characters                                    |
| `BETTER_AUTH_URL`                                                                                | `http://localhost:4000`                                                  |
| `WEB_ORIGIN`                                                                                     | `http://localhost:5173`                                                  |
| `MONGODB_URI`                                                                                    | `mongodb://localhost:27017/chronos?replicaSet=rs0&directConnection=true` |
| `SMTP_HOST`, `SMTP_PORT`                                                                         | `127.0.0.1`, `1025` (Mailpit)                                            |
| `SMTP_FROM`                                                                                      | Sender address for outgoing mail                                         |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                                                     | Optional. Test-mode values only (`sk_test_…`, `whsec_…`)                 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_TOKEN_ENCRYPTION_KEY` | Optional. Google Calendar sync ([setup](docs/google-calendar.md))        |

Never commit `apps/api/.env`.

**3. Start the database and seed demo data**

```powershell
docker compose up -d
docker compose wait mongo-init
$env:SEED_USER_PASSWORD = Read-Host 'Choose a demo password (8-128 characters)'
pnpm demo:init
Remove-Item Env:SEED_USER_PASSWORD
```

**4. Run**

```powershell
pnpm dev
```

| Service          | URL                              |
| ---------------- | -------------------------------- |
| Web app          | http://localhost:5173            |
| API health check | http://localhost:4000/api/health |
| Captured email   | http://localhost:8025            |

**Optional: Stripe test payments.** Put a test secret key in
`STRIPE_SECRET_KEY`, install the [Stripe CLI](https://docs.stripe.com/stripe-cli)
and run the command below in a second terminal. Copy the printed `whsec_…`
value into `STRIPE_WEBHOOK_SECRET` and restart the API. Pay with test card
`4242 4242 4242 4242`, any future date and any CVC.

```powershell
stripe listen --events "checkout.session.completed,checkout.session.async_payment_failed,checkout.session.expired" --forward-to http://localhost:4000/api/finance/stripe/webhook
```

**Commands**

| Command                               | What it does                                          |
| ------------------------------------- | ----------------------------------------------------- |
| `pnpm dev`                            | Generate the API contract, start API and web          |
| `pnpm demo:init` / `pnpm demo:delete` | Create / remove the demo users and records            |
| `pnpm api:generate`                   | Regenerate `openapi.json` and web client types        |
| `pnpm test:all`                       | Run API and web tests                                 |
| `pnpm check`                          | Format check, lint, type check, tests and both builds |
| `pnpm build`                          | Production build of API and web                       |
| `docker compose stop`                 | Stop MongoDB and Mailpit, keeping data                |
| `docker compose down -v`              | Remove containers and delete local data               |

## API References

The full OpenAPI 3.1 contract (`apps/api/openapi.json`) is generated from the
backend via `pnpm api:generate` ([generator](apps/api/scripts/generate-openapi.ts))
and is gitignored. All routes are under `/api`, use JSON, and need a session
cookie unless stated otherwise. Common errors: `400` invalid input, `401` not signed in, `403`
wrong role or not your record, `404` not found, `409` state conflict (stale
revision, deadline passed, already decided).

| Method  | Route                                            | Roles                               | Description                                                                                                        |
| ------- | ------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `POST`  | `/api/auth/sign-in/email`                        | Public                              | Sign in with `email` and `password`. Sets the session cookie.                                                      |
| `GET`   | `/api/notifications`                             | All                                 | Own notifications, newest first. Query: `filter`, `limit`, `cursor`.                                               |
| `PATCH` | `/api/notifications/{notificationId}/read`       | All                                 | Mark one own notification read. Someone else's ID returns `404`.                                                   |
| `POST`  | `/api/terms`                                     | Administrator                       | Create a term with `name`, `academicYear`, `season` and six dates. Returns `201`; duplicate year+season `409`.     |
| `GET`   | `/api/schedules/me/export`                       | Normal / Advising Student           | Download the processed schedule. `409` if the schedule is not processed yet.                                       |
| `POST`  | `/api/requests/slot-change-requests`             | Advising Student                    | Body: `courseCode`, `componentType`, `currentSlotId`, `preferenceNote`. `409` if a pending request already exists. |
| `PATCH` | `/api/requests/slot-change-requests/{id}/review` | Advisor (own students), Coordinator | Approve with a replacement slot, or reject. Seats move in one transaction.                                         |
| `POST`  | `/api/schedules/students/{studentId}/process`    | Advisor, Coordinator                | Process a review-ready schedule. Body: `expectedRevision`. `409` on stale revision or open requests.               |
| `POST`  | `/api/finance/extra-hours/{id}/decision`         | Coordinator                         | Body: `decision` (`approved`/`rejected`), `responseNote`. `409` if already decided.                                |
| `POST`  | `/api/finance/extra-hours/{id}/pay`              | Advising Student                    | Body: `method` (`wallet` or `gateway`). Gateway returns a Stripe Checkout URL; `502`/`503` if Stripe fails.        |
| `GET`   | `/api/finance/wallet`                            | Advising Student                    | Own balance (EGP) and transaction history.                                                                         |

Example request:

```http
POST /api/finance/extra-hours/6740c1f2a9b3e4d5c6f70812/decision
Content-Type: application/json

{ "decision": "rejected", "responseNote": "Credit-hour limit already reached." }
```

More detail on individual areas: [authentication](docs/authentication.md),
[schedules](docs/schedules.md), [notifications](docs/notifications.md),
[Google Calendar](docs/google-calendar.md).

## Tests

Tests use [Vitest](https://vitest.dev/) (Jest-compatible `describe`/`it`/`expect`
API). API tests cover services, routes (via a real HTTP listener) and, where
needed, a real MongoDB replica set. Web tests use Testing Library on Happy DOM.
Manual test cases per requirement are listed in
[docs/test-scenarios.md](docs/test-scenarios.md).

**Running the tests**

```powershell
pnpm test:all
```

Integration tests (`*.integration.test.ts`) are skipped unless
`MONGODB_TEST_URI` points to a replica set. Each test creates and drops its own
database, so use the Docker replica set but never the `chronos` database name:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true"
pnpm test:all
```

**Example tests**

| #   | Test                                                                                                                                          | What it checks                                                                                                                                 | Expected outcome                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | [`persists every term and season date as a UTC instant`](apps/api/src/domains/terms/service.test.ts)                                          | Creating a term with Cairo-offset dates stores each date as UTC (e.g. `23:59:59+03:00` → `20:59:59Z`).                                         | All six dates saved as UTC; term timezone is `Africa/Cairo`.    |
| 2   | [`does not allow coordinator re-add to reactivate an administrator-disabled account`](apps/api/src/domains/accounts/policy.test.ts)           | An advisor deactivated by an Administrator stays locked out even if a Coordinator adds them back.                                              | `canAuthenticate` returns `false`.                              |
| 3   | [`atomically changes only the owned open request to Withdrawn`](apps/api/src/domains/requests/req39-withdraw-swap-request.test.ts)            | Withdrawing a swap request filters by owner and `status: "Open"` in one update. A companion case rejects Completed/Withdrawn/Expired requests. | Status becomes `Withdrawn`; other states return `409`.          |
| 4   | [`labels deferred confirmation accurately and never calls it a paid receipt`](apps/api/src/domains/finance/receipt-pdf.test.ts)               | Generates the deferred-payment PDF and reads its text back.                                                                                    | PDF contains installment and amount due, not "Payment receipt". |
| 5   | [`isolates recipients and treats a foreign ID as missing`](apps/api/src/domains/notifications/repository.integration.test.ts) (needs MongoDB) | User B tries to mark user A's notification read.                                                                                               | Returns `null`; both unread counts stay at 1.                   |
| 6   | [`shows row errors and cannot confirm an invalid preview`](apps/web/src/pages/courses/CourseImportPanel.test.tsx)                             | Course CSV import UI with a row error (credit hours over 30).                                                                                  | Error shown for row 3; Confirm import disabled; no import call. |

Excerpt of test 3:

```ts
it("atomically changes only the owned open request to Withdrawn", async () => {
  // ...mocks for SwapRequest.findOne / findOneAndUpdate...
  await expect(service.withdrawSwapRequest(normalStudent, requestId)).resolves.toEqual({
    id: requestId,
    status: "Withdrawn",
  });

  const ownedFilter = { _id: new Types.ObjectId(requestId), requester: profileId };
  expect(findOne).toHaveBeenCalledWith(ownedFilter);
  expect(findOneAndUpdate).toHaveBeenCalledWith(
    { ...ownedFilter, status: "Open" },
    { $set: { status: "Withdrawn" } },
    { new: true, runValidators: true },
  );
});
```

## How to Use

After `pnpm demo:init`, sign in at http://localhost:5173 with one of these
fictional accounts and the password you chose:

| Role             | Email                                         | Try this                                          |
| ---------------- | --------------------------------------------- | ------------------------------------------------- |
| Normal Student   | `chronos.normal-student@student.guc.edu.eg`   | Timetable, swap requests, Google Calendar         |
| Advising Student | `chronos.advising-student@student.guc.edu.eg` | Transcript, preferences, wallet and payments      |
| Advisor          | `chronos.advisor@guc.edu.eg`                  | Students, draft schedules, extra-hours requests   |
| Coordinator      | `chronos.coordinator@guc.edu.eg`              | Pending work, request decisions, schedule history |
| Administrator    | `chronos.administrator@guc.edu.eg`            | Terms, courses, offerings, account status         |

The seed also creates more advising students (`chronos.advising-student-2` to
`-14`) and advisors (`chronos.advisor-2` to `-5`) in different workflow states.
Password-reset emails appear in Mailpit at http://localhost:8025.

To remove the demo data, run `pnpm demo:delete` with the same
`SEED_USER_PASSWORD` set.

## Contribute

Bug reports and pull requests are welcome. The project has known gaps (see
[Build Status](#build-status)), so those are good places to start.

1. Open an issue with the requirement number, role, steps to reproduce, and
   expected vs. actual behaviour. Use fictional data in screenshots.
2. Create a branch from `main` named by type: `feat/…`, `fix/…`, `docs/…`,
   `refactor/…`, `chore/…`.
3. Follow [docs/architecture.md](docs/architecture.md) and the
   [code style](#code-style). Add tests for academic rules, permissions and
   multi-record writes.
4. If you change a route or schema, run `pnpm api:generate`.
5. Run `pnpm check` (with `MONGODB_TEST_URI` set if you touched database code)
   and open a pull request. CI must pass before merge.

Integrate through pull requests or merge commits. Do not rebase shared branches
or force-push, and keep `main` runnable. Never commit `.env` files, secrets or
real student data.

## Credits

**Team** — Kolo-3ala-Allah project team; see the
[contributor history](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/graphs/contributors).

**Specification** — GUC CSEN 704 / DMET 706 course workbook and evaluation
guide.

**Documentation and guides used**

- [React](https://react.dev/), [Express](https://expressjs.com/),
  [Mongoose](https://mongoosejs.com/docs/),
  [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/),
  [Better Auth](https://www.better-auth.com/docs),
  [Tailwind CSS](https://tailwindcss.com/docs),
  [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview),
  [Zod](https://zod.dev/), [Vitest](https://vitest.dev/guide/),
  [PDFKit](https://pdfkit.org/), [Nodemailer](https://nodemailer.com/).
- Stripe: [API keys](https://docs.stripe.com/keys),
  [Checkout Sessions](https://docs.stripe.com/api/checkout/sessions),
  [webhook signatures](https://docs.stripe.com/webhooks/signature),
  [Stripe CLI](https://docs.stripe.com/stripe-cli),
  [testing](https://docs.stripe.com/testing).
- Google: [OAuth 2.0 for web servers](https://developers.google.com/identity/protocols/oauth2/web-server),
  [Calendar API scopes](https://developers.google.com/workspace/calendar/api/auth),
  [recurring events](https://developers.google.com/workspace/calendar/api/guides/recurringevents);
  IETF [RFC 6749](https://www.rfc-editor.org/rfc/rfc6749).
- MongoDB [8.0 release notes](https://www.mongodb.com/docs/v8.0/release-notes/8.0/)
  (kernel compatibility, used for CI runner choice).

**Design references**

- Nielsen Norman Group: [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/),
  [Visual Hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/),
  [Skeleton Screens](https://www.nngroup.com/articles/skeleton-screens/),
  [Warm Minimalism](https://www.nngroup.com/articles/warm-minimalism/),
  [Design Systems 101](https://www.nngroup.com/articles/design-systems-101/).
- W3C WAI: [WCAG 2.2](https://www.w3.org/WAI/WCAG22/understanding/),
  [Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
- [GOV.UK Design System — Headings](https://design-system.service.gov.uk/styles/headings/).
- Emil Kowalski: [review-animations standards](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md),
  [You don't need animations](https://emilkowal.ski/ui/you-dont-need-animations).
- InterfaceKit: [How to Make UI Not Look AI-Generated](https://guides.interfacekit.io/make-ui-not-look-ai-generated).

**Fonts and icons** — [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans),
[Material Symbols](https://github.com/google/material-design-icons),
[DejaVu Sans](https://dejavu-fonts.github.io/) (transcript PDFs).

**README template** — Great Learning, [README File: Everything You Need to Know](https://www.mygreatlearning.com/blog/readme-file/).

## License

**Project code:** the team has not chosen a license yet, so no license is
granted for Chronos's own code. All rights are reserved by the contributors
until a `LICENSE` file is added.

**Third-party software and assets** keep their own licenses:

| Component                                                                                                                                                                                        | License                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stripe API (payment gateway, test mode)                                                                                                                                                          | Used under the [Stripe Services Agreement](https://stripe.com/legal/ssa). Stripe's official SDKs are [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0); Chronos calls the HTTPS API directly and bundles no Stripe code. |
| `googleapis` (Google Calendar client)                                                                                                                                                            | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)                                                                                                                                                                        |
| TypeScript, PDF.js (`pdfjs-dist`), `@google/genai`                                                                                                                                               | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)                                                                                                                                                                        |
| Material Symbols                                                                                                                                                                                 | [Apache 2.0](https://github.com/google/material-design-icons/blob/master/LICENSE)                                                                                                                                                |
| React, React Router, Express, Mongoose, Better Auth, Zod, zod-to-openapi, TanStack Query, Zustand, Tailwind CSS, Vite, PDFKit, csv-parse, openapi-fetch, Vitest, Testing Library, Happy DOM, Oxc | MIT                                                                                                                                                                                                                              |
| Nodemailer                                                                                                                                                                                       | MIT-0                                                                                                                                                                                                                            |
| Mailpit                                                                                                                                                                                          | [MIT](https://github.com/axllent/mailpit/blob/develop/LICENSE)                                                                                                                                                                   |
| MongoDB Community Server                                                                                                                                                                         | [Server Side Public License](https://www.mongodb.com/legal/licensing/server-side-public-license)                                                                                                                                 |
| Plus Jakarta Sans                                                                                                                                                                                | [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/plusjakartasans/OFL.txt)                                                                                                                               |
| DejaVu Sans                                                                                                                                                                                      | [Bitstream Vera / DejaVu license](apps/api/assets/fonts/LICENSE)                                                                                                                                                                 |

Full dependency versions are in each `package.json` and `pnpm-lock.yaml`.
