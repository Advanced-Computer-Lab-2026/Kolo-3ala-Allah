# Chronos demo test scenarios

This is the manual acceptance checklist for the implemented UI and API flows. The workbook at `.agent/requirements/requirements.md` remains the source of behavior. The demo records are fictional. Record manual run results in the `Result` column before an evaluation; original requirement cases retain their existing status. The focused UI checks below do not change the status of unexecuted requirement cases. Historical automated evidence remains dated separately.

## UI redesign verification — 28 October 2026

Setup: local Windows, Node 24.13.0, pnpm 11.21.0, Brave, isolated MongoDB 8.3 replica set and fictional demo accounts. Desktop viewport 1440 × 1000; phone 390 × 844 and selected 320 × 740 checks. These cases verify specific UI behavior, not complete business workflows.

### Account access and navigation — Req 1–4

| Case ID | Actors / steps                                                                                          | Expected result                                                                                                         | Result                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| UI-001  | Sign in as fictional Advising Student, Administrator and Coordinator; navigate between available pages. | Correct role destinations, route-specific title, focus moves into main content.                                         | Passed in browser, 28 October 2026.                                            |
| UI-002  | Open phone navigation at 390 px; inspect destinations; choose Wallet; close with Escape at 320 px.      | Every available destination is reachable; modal is named, Escape closes; no horizontal page overflow in inspected view. | Passed in browser, 28 October 2026. Other device/browser combinations Pending. |
| UI-003  | Request/reset password, mismatched confirmation, expired code and email delivery.                       | Associated errors, invalid field focus, accurate generic messaging and backend rules.                                   | Component regressions Passed; complete live reset/email flow Pending.          |

### Student roster and catalogue — Req 6–9, 18–21

| Case ID | Actors / steps                                                                                         | Expected result                                                                                                                  | Result                                                            |
| ------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| UI-004  | Administrator opens roster at 390 px, selects Mohamed Salah, closes inspector.                         | Details are revealed below header, focus enters named region and returns to the student action; summary retains required fields. | Passed in browser, 28 October 2026; inspector top measured 96 px. |
| UI-005  | Open course details; Tab from last control, Escape; open create form and search prerequisites by name. | Focus stays in dialog and returns on close; named search results and selected controls expose state.                             | Passed in browser, 28 October 2026. No course saved/deleted.      |

### Advising administration and templates — Req 12, 29

| Case ID | Actors / steps                                                        | Expected result                                                           | Result                                                                                                                              |
| ------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| UI-006  | Coordinator activates Remove beside fictional advisor, then Cancel.   | Named confirmation explains impact; cancel preserves advisor.             | Passed in browser, 28 October 2026; no removal submitted.                                                                           |
| UI-007  | Coordinator selects Winter 2026 / CS / semester 5 / group 1 template. | Human-readable course/group/day/time/room controls replace technical IDs. | Passed for display in browser, 28 October 2026. Save and stale revision recovery covered by component tests; live mutation Pending. |

### Schedule, preferences and wallet — Req 31–34, 39, 58, 89

| Case ID | Actors / steps                                                                                           | Expected result                                                                                        | Result                                                     |
| ------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| UI-008  | Advising Student opens review-ready registered schedule.                                                 | Readable term/year, advising label and explicitly non-final state; no processed claim.                 | Passed in browser, 28 October 2026.                        |
| UI-009  | Open calendar session, Tab, Escape.                                                                      | Full meeting details, focus containment and restoration; no tile-internal scrollbar in inspected grid. | Passed in browser, 28 October 2026.                        |
| UI-010  | Open phone Wallet.                                                                                       | Transaction amount, context and resulting balance readable without lateral page scrolling.             | Passed in browser, 28 October 2026. No financial mutation. |
| UI-011  | Coordinator opens student timetable with no saved preferences; student opens preferences after deadline. | Non-blocking empty staff state, accurate deadline and disabled student edits.                          | Passed in browser, 28 October 2026.                        |
| UI-012  | Withdraw an open normal-student swap request, including failure/cancel paths.                            | Confirmation and accessible failure recovery preserve lifecycle rules.                                 | Component/API tests Passed; live withdrawal Pending.       |

### Cross-cutting accessibility and motion

| Case ID | Actors / steps                                                                               | Expected result                                                                               | Result                                                           |
| ------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| UI-013  | Real screen reader, forced colors, reduced motion, 200–400% zoom and representative devices. | Correct announcements, contrast/focus, no lost functionality, nonessential motion suppressed. | Pending. Source and component checks do not establish this pass. |

## How to run against an isolated database

First complete the Node 24, pnpm 11 and API environment setup in [README](../README.md#start-locally), including a local `BETTER_AUTH_SECRET`. Use a local MongoDB replica set. The URI below selects a separate database named `chronos_scenarios` so demo initialization and cleanup cannot touch the normal `chronos` database. Keep the API and demo commands pointed at this same URI for the whole run.

```powershell
docker compose up -d
docker compose wait mongo-init
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017/chronos_scenarios?replicaSet=rs0&directConnection=true'
$env:SEED_USER_PASSWORD = Read-Host 'Choose a local demo password (8–128 characters)'
pnpm demo:init
pnpm dev
```

Open `http://localhost:5173`; use Mailpit at `http://localhost:8025` for reset emails. The value entered for `SEED_USER_PASSWORD` is local test data; this document intentionally contains no password. Re-running `pnpm demo:init` preserves existing passwords and user-edited demo schedules, workflow actions, and notification read state. To restore a clean fixture set, stop the API, run `pnpm demo:delete`, then `pnpm demo:init`, then restart `pnpm dev`. Clear the shell variables when finished:

```powershell
Remove-Item Env:SEED_USER_PASSWORD
Remove-Item Env:MONGODB_URI
```

Never point `pnpm demo:delete` at a shared or production database. Demo commands reject `NODE_ENV=production`; cleanup removes records carrying the demo seed tag and preserves unrelated records.

Run each mutating scenario from a fresh fixture set, or restore it before the next scenario. For example, Req 30 moves the normal student to Group 2, while Req 35 requires that student to remain in Group 1. Reinitialization alone preserves that change; use delete/init to reset it. Sign in at a human pace: authentication rate limits also apply to demo users.

## Verified run: 2026-10-11

The actual `pnpm demo:init` command succeeded against the isolated replica-set database `chronos_demo_scenarios_run`. A second initialization succeeded without duplicating accounts. `pnpm demo:delete` then succeeded; every remaining collection contained zero documents, and the disposable database was removed.

| Fresh fixture                 | Verified count / examples                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Accounts and student profiles | 18 accounts across all five roles; 11 student profiles                                                                           |
| Catalogue                     | 75 courses: 65 workbook courses and 10 clearly identified demo electives                                                         |
| Terms and offerings           | 5 terms; 9 offerings (7 current Winter 2026, 2 historical Summer 2026)                                                           |
| Schedules                     | 2 standard templates; 10 student schedules and 10 workflows; the eleventh student has no schedule                                |
| Notifications                 | 42 total; student 2 has 25 (12 read, 13 unread); the other 17 accounts have one welcome notice each                              |
| Transcript records            | 33 attended-term records; 30 course result records; two attended academic years with empty, original, makeup and retake examples |
| Wallets                       | 20 transactions across 10 advising wallets; each balance is EGP 450                                                              |
| Mandatory-course records      | 4 academic records and 3 removal requests (2 pending, 1 approved)                                                                |

The five tests in [demo scenario acceptance](../apps/api/src/infrastructure/demo-scenarios.integration.test.ts) provision the real demo fixtures and exercise a live local HTTP server. They verify sign-in/profile reads for all 18 identities, notification pagination/read state/recipient isolation, wallet IDs and edits surviving reinitialization, the complete student schedule-visibility matrix, transcript and wallet reads for all ten advising students, mandatory candidates and the pending-removal filter. [Advising fixture integration](../apps/api/src/domains/advising/demo-records.integration.test.ts) additionally checks duplicate attempts, approved exclusions, preservation of tester edits and unrelated records, and repeated cleanup.

Before Req58 was integrated, `pnpm check` passed with **1,046 tests**: **855 API tests in 65 files** and **191 web tests in 24 files**, with **no skipped tests**. Formatting, lint, type checking, generated API contracts and both builds passed. The Req58 feature verification on 11 October 2026 with Node.js 24.13.0 passed **1,014 tests**: **822 API and 192 web**, with no skipped tests. The combined check after merge is pending. These runs provide automated API/component evidence; the manual browser checklist below remains pending unless a case records otherwise.

To repeat the complete verification, point the test runner at a local disposable replica set:

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm check
Remove-Item Env:MONGODB_TEST_URI
```

The MongoDB integration suites create separate test databases. Without `MONGODB_TEST_URI`, those suites skip and the result does not establish fixture persistence or transaction correctness.

| Scenario area                                               | Additional automated coverage                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication, sessions, account status                    | `infrastructure/auth.test.ts`, `domains/accounts/account-status-service.test.ts`                                                                                                                                                                                                                                                                                                                |
| Notification repeated/concurrent reads                      | `domains/notifications/repository.integration.test.ts`                                                                                                                                                                                                                                                                                                                                          |
| Advisor membership, assignment, outbox                      | `domains/accounts/advisor-lifecycle.integration.test.ts`, `advisor-notifications.test.ts`, `req14-advisor-assignment.test.ts`                                                                                                                                                                                                                                                                   |
| Catalogue import and offering integrity                     | `domains/courses/import.integration.test.ts`, `domains/offerings/mutation.integration.test.ts`, `publication.integration.test.ts`                                                                                                                                                                                                                                                               |
| Template creation, assignment and seat accounting           | `domains/schedules/standard-template-creation.integration.test.ts`, `standard-group-assignment.integration.test.ts`                                                                                                                                                                                                                                                                             |
| Swap input, eligibility and deadline rules                  | `domains/requests/req35-swap-request.test.ts`, `domains/schedules/destination-service.test.ts`                                                                                                                                                                                                                                                                                                  |
| Advising filters, academic history and mandatory candidates | `domains/advising/req52-filters.integration.test.ts`, `academic-history-service.test.ts`, `req61-mandatory-candidates.test.ts`                                                                                                                                                                                                                                                                  |
| Preferences before/after deadline and concurrent writes     | `domains/advising/preferences-service.test.ts`, `preferences-persistence.integration.test.ts`                                                                                                                                                                                                                                                                                                   |
| Req58 staff preference read and presentation                | API: `domains/advising/preferences-routes.test.ts`, `preferences-service.test.ts`, `preferences-persistence.integration.test.ts`; web: `apps/web/src/pages/schedules/schedules-preferences-staff.test.tsx`, `apps/web/src/pages/advising/components/StudentPreferencesCard.test.tsx` (Passed in the Req58 feature verification; combined post-merge check passed; see Req58 verification below) |
| Transcript persistence, permissions and Unicode PDF         | `domains/transcripts/persistence.integration.test.ts`, `routes.test.ts`, `pdf.test.ts`                                                                                                                                                                                                                                                                                                          |
| Demo repeat initialization and cleanup preservation         | `infrastructure/demo-system.integration.test.ts`                                                                                                                                                                                                                                                                                                                                                |

API paths in the last table are relative to `apps/api/src/`; paths prefixed with `apps/web/` are repository-relative. Web component suites cover the corresponding page controls, loading/error handling and permission-dependent rendering.

## Demo login matrix

All rows use the local password chosen during the first `pnpm demo:init`. There is no public signup. Primary account names and suffixes are from `demo-fixtures.ts`; student IDs and sample academic data are supplied by `demo-profiles.ts`.

| Actor key             | Role             | Login email                                      | Fixture / notes                                                             |
| --------------------- | ---------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| `normal-student`      | Normal Student   | `chronos.normal-student@student.guc.edu.eg`      | Omar Ahmed · student ID `64-10001` · processed standard group 1             |
| `advising-student`    | Advising Student | `chronos.advising-student@student.guc.edu.eg`    | Mohamed Salah · `64-10002` · review-ready                                   |
| `advising-student-2`  | Advising Student | `chronos.advising-student-2@student.guc.edu.eg`  | Mariam El-Sayed · `64-10003` · processed                                    |
| `advising-student-3`  | Advising Student | `chronos.advising-student-3@student.guc.edu.eg`  | Youssef Ali · `64-10004` · incomplete draft                                 |
| `advising-student-4`  | Advising Student | `chronos.advising-student-4@student.guc.edu.eg`  | Nour Ibrahim · `64-10005` · reopened / hidden                               |
| `advising-student-5`  | Advising Student | `chronos.advising-student-5@student.guc.edu.eg`  | Laila Samir · `64-10006` · no schedule; enrollment inactive, account active |
| `advising-student-6`  | Advising Student | `chronos.advising-student-6@student.guc.edu.eg`  | Ahmed Tarek · `64-10007` · complete private draft                           |
| `advising-student-7`  | Advising Student | `chronos.advising-student-7@student.guc.edu.eg`  | Farida Mahmoud · `64-10008` · review release with pending-approval workflow |
| `advising-student-8`  | Advising Student | `chronos.advising-student-8@student.guc.edu.eg`  | Hana Khaled · `64-10009` · stale release / hidden                           |
| `advising-student-9`  | Advising Student | `chronos.advising-student-9@student.guc.edu.eg`  | Adam Sherif · `64-10010` · review-ready                                     |
| `advising-student-10` | Advising Student | `chronos.advising-student-10@student.guc.edu.eg` | Dina Hossam · `64-10011` · processed                                        |
| `advisor`             | Advisor          | `chronos.advisor@guc.edu.eg`                     | Dr. Nadia Hassan                                                            |
| `advisor-2`           | Advisor          | `chronos.advisor-2@guc.edu.eg`                   | Dr. Amr Farouk                                                              |
| `advisor-3`           | Advisor          | `chronos.advisor-3@guc.edu.eg`                   | Dr. Manal Youssef                                                           |
| `advisor-4`           | Advisor          | `chronos.advisor-4@guc.edu.eg`                   | Dr. Hany Adel                                                               |
| `advisor-5`           | Advisor          | `chronos.advisor-5@guc.edu.eg`                   | Dr. Tamer Ibrahim                                                           |
| `coordinator`         | Coordinator      | `chronos.coordinator@guc.edu.eg`                 | Dr. Karim Mostafa                                                           |
| `administrator`       | Administrator    | `chronos.administrator@guc.edu.eg`               | Salma Adel                                                                  |

## Result labels and safety

- **Fresh demo**: runs against a newly initialized `chronos_scenarios` database without editing fixtures first.
- **Controlled setup**: use only the isolated database; create a disposable term/course/offering/user state through the UI/API or restore the fresh demo afterward. Do not guess IDs: select records shown in the UI or read the returned IDs from the API.
- **Automated-only**: depends on concurrency, rollback, token reuse, or precise clock control. Exercise through the repository's existing automated tests; a manual click-through cannot establish the invariant.
- **Deferred / unavailable**: the workbook requirement is not implemented in the current routes/pages. Do not mark it passed based on a neighboring screen.

## Tests by requirement

Each requirement has its own section and test IDs (`REQ-<three-digit requirement>-<case>`). Results are independent: a shared setup or passing neighboring requirement does not mark another requirement passed. All Sprint 1 requirements appear below. Req58 has an implemented staff read view in the selected student's schedule context; full draft creation and editing remain unavailable. Req 35 is included because its submission flow is already implemented, and Req 24 explicitly records that duplication is deferred.

For API steps, use the user ID returned by the roster, not the displayed university student ID. Use each requirement's workbook link to review its full rules before recording a result. Controlled setup and precise-clock/concurrency cases are identified in the relevant sections and automated coverage table.

### Req 1 — Sign in

Source: [Requirement 1](../.agent/requirements/requirements.md#requirement-1). All five roles sign in with pre-existing GUC accounts; student and staff email domains differ, signup is unavailable, and only active accounts may log in.

Setup and actors: Fresh demo; use all entries in the demo login matrix and the local seed password.

| ID         | Steps                                                                                                                                | Expected outcome                                                                                     | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------- |
| REQ-001-01 | Sign in once with each of the 18 listed demo identities.                                                                             | Every active account reaches its home with the correct role.                                         | Pending |
| REQ-001-02 | On `/login`, try a wrong password and an address outside the applicable GUC domain; inspect signup availability.                     | Invalid credentials are rejected, no session is created, and public signup is unavailable.           | Pending |
| REQ-001-03 | As Administrator, deactivate `64-10011` in `/roster`; attempt login as `advising-student-10`, then reactivate the account and retry. | While inactive login is rejected; after reactivation login succeeds. Account records remain present. | Pending |

### Req 2 — Reset password by email OTP

Source: [Requirement 2](../.agent/requirements/requirements.md#requirement-2). A one-time password sent to the user's GUC email resets the password.

Setup and actors: Fresh demo; Coordinator account; API and Mailpit running with captured mail available at `http://localhost:8025`.

| ID         | Steps                                                                                                                                                  | Expected outcome                                                                     | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------- |
| REQ-002-01 | Request a reset for `chronos.coordinator@guc.edu.eg`; inspect Mailpit, enter the newest code on `/reset-password`, then sign in with the new password. | Mail contains the OTP; the new password authenticates the Coordinator.               | Pending |
| REQ-002-02 | Reuse the consumed code to attempt another reset.                                                                                                      | The code is rejected and does not change the password.                               | Pending |
| REQ-002-03 | Submit an incorrect or expired OTP on the reset page.                                                                                                  | Reset is rejected and no password change occurs.                                     | Pending |
| REQ-002-04 | Keep an authenticated session before resetting the password; after reset, try the old password and the old session.                                    | Old credentials and pre-reset sessions cannot retain access; the new password works. | Pending |

### Req 3 — Log out

Source: [Requirement 3](../.agent/requirements/requirements.md#requirement-3). Each role can end its authenticated session.

Setup and actors: Fresh demo; sign in as each role, including `normal-student`.

| ID         | Steps                                                                                               | Expected outcome                                                                        | Result  |
| ---------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------- |
| REQ-003-01 | Sign in, select Sign out, then revisit `/profile` and `/timetable`. Repeat with one staff identity. | Session is cleared; protected pages return to login and do not show prior account data. | Pending |
| REQ-003-02 | After logout, use browser Back or refresh a previously protected page.                              | Authenticated content remains unavailable until a new sign-in.                          | Pending |

### Req 4 — View own profile

Source: [Requirement 4](../.agent/requirements/requirements.md#requirement-4). Each user sees their own name, GUC email and role; student profile fields are role-specific, and users cannot view another user's profile.

Setup and actors: Fresh demo; one identity from each role and another student ID selected from `/roster`.

| ID         | Steps                                                                                                                                                                                                | Expected outcome                                                                               | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------- |
| REQ-004-01 | Sign in as each role and inspect Home and `/profile`; for `advising-student`, check student ID, type, MET faculty, major, semester, standing, schedule status and assigned advisor where applicable. | Each profile shows the signed-in user's full name, GUC email, role and applicable fields only. | Pending |
| REQ-004-02 | As `normal-student`, request another student's details through `GET /api/accounts/students/<other-id>`.                                                                                              | Access is denied; no other student's profile data is returned.                                 | Pending |

### Req 5 — Read in-app notifications

Source: [Requirement 5](../.agent/requirements/requirements.md#requirement-5). Users view their own inbox and can mark a notification read.

Setup and actors: Fresh demo; use `advising-student` and `advising-student-2` (25 seeded notices: 12 read and 13 unread); other users have a welcome notice.

| ID         | Steps                                                                                                                                      | Expected outcome                                                                                                                             | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-005-01 | Open `/notifications`, mark an unread welcome notice read, filter to unread, refresh, then return to all; check header count/Home preview. | Read state persists; unread filter and count update, and the notice remains in the recipient's all view.                                     | Pending |
| REQ-005-02 | As `advising-student-2`, page through notices and mark one read; sign in as another user and request that notice by ID.                    | Pages contain 20 then 5 items with no duplicate IDs; initial unread count is 13 and falls to 12; another user's notice is not exposed (404). | Pending |
| REQ-005-03 | Reinitialize after marking a notice read; run concurrent/repeated read integration tests.                                                  | Rerun preserves read state; repeated/concurrent writes retain the first read time.                                                           | Pending |

### Req 6 — View student workflow roster

Source: [Requirement 6](../.agent/requirements/requirements.md#requirement-6). Coordinator and Administrator see all GUC students, identity and academic fields, assigned advisor when applicable, calculated workflow status, blocking step and last update.

Setup and actors: Fresh demo; Coordinator, Administrator and Advisor; `/roster`.

| ID         | Steps                                                                                                                                             | Expected outcome                                                                                                                                                        | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-006-01 | As Coordinator, inspect `/roster` for Normal and Advising Students and their identifying, academic and workflow columns. Repeat as Administrator. | Both roles can view the student list with full name, email, student ID/type, major, semester, advisor where applicable, workflow status, blocking step and update time. | Pending |
| REQ-006-02 | As Advisor, attempt to open the all-student roster.                                                                                               | Advisor sees only advising students, including students assigned to other Advisors; Normal Student is excluded.                                                         | Pending |

### Req 7 — Search students

Source: [Requirement 7](../.agent/requirements/requirements.md#requirement-7). Coordinator and Administrator search by student ID, full name or GUC email.

Setup and actors: Fresh demo; Coordinator and Administrator; known fixture `64-10002`, Mohamed Salah, `chronos.advising-student@student.guc.edu.eg`.

| ID         | Steps                                                                                    | Expected outcome                                                                                               | Result  |
| ---------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-007-01 | Search `/roster` by `64-10002`, then by `Mohamed Salah`, then by the exact GUC email.    | Each query returns the expected student.                                                                       | Pending |
| REQ-007-02 | Repeat a search as Coordinator and Administrator; then attempt roster search as Advisor. | Coordinator and Administrator search both student types; Advisor searches remain limited to advising students. | Pending |

### Req 8 — Filter students

Source: [Requirement 8](../.agent/requirements/requirements.md#requirement-8). Coordinator and Administrator filter by type, assigned advisor, major, semester, standing, workflow status, blocking step and account status.

Setup and actors: Fresh demo; Coordinator and Administrator; use fixture values shown in `/roster`. For account-status filtering, use an Administrator to deactivate and then reactivate a demo student.

| ID         | Steps                                                                                                                                                 | Expected outcome                                                                              | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------- |
| REQ-008-01 | Apply each academic/workflow filter separately: student type, advisor, major, current semester, academic standing, workflow status and blocking step. | Each filter returns only matching students; clearing it restores the unfiltered results.      | Pending |
| REQ-008-02 | Filter by account status with one demo student inactive, then active; repeat as Coordinator.                                                          | Inactive/active results match the selected state for both authorized viewer roles.            | Pending |
| REQ-008-03 | Attempt to use the coordinator/admin roster filters as Advisor.                                                                                       | Advisor results remain restricted to advising students; filters cannot expose Normal Student. | Pending |

### Req 9 — Open student details from results

Source: [Requirement 9](../.agent/requirements/requirements.md#requirement-9). Coordinator and Administrator select a student from displayed search/filter results to open details.

Setup and actors: Fresh demo; Coordinator, Administrator and Advisor; `/roster`.

| ID         | Steps                                                                                                                                                | Expected outcome                                                                                                                                     | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-009-01 | As Coordinator and Administrator, search for `64-10002`, select the displayed result, and inspect the student drawer. Repeat from a filtered result. | Selected result opens details for the same student, with matching identity and profile information.                                                  | Pending |
| REQ-009-02 | As Advisor, search/select a Normal Student and then an Advising Student.                                                                             | Normal-student details remain forbidden; an advisor may open only permitted advising-student details, including students assigned to other Advisors. | Pending |

### Req 10 — Activate or deactivate accounts

Source: [Requirement 10](../.agent/requirements/requirements.md#requirement-10). Administrator changes account status; deactivation blocks login and retains academic, schedule and audit history. The current UI exposes this control in a **student details** drawer only, although the generic API supports user account status operations; record this UI scope when evaluating the requirement.

Setup and actors: Fresh demo; Administrator and Coordinator; target `64-10011` (Dina Hossam / `advising-student-10`).

| ID         | Steps                                                                                                                                                                   | Expected outcome                                                                                                                                         | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-010-01 | As Administrator, open the student drawer in `/roster`, deactivate `64-10011`, inspect the status, attempt student login, then reactivate.                              | UI status changes persist; inactive login is rejected and active login succeeds again.                                                                   | Pending |
| REQ-010-02 | Compare academic and schedule records before/after deactivation; use account-status tests for stored history/session behavior.                                          | Existing records remain intact. An already authenticated inactive account loses access; no unavailable activity-history page is required for this check. | Pending |
| REQ-010-03 | As Coordinator, attempt the student status mutation; separately, use the generic account-status API as Administrator for a non-student fixture if evaluating API scope. | Coordinator mutation is rejected. Record API result separately from the student-only UI behavior.                                                        | Pending |

### Req 11 — Add an advisor

Source: [Requirement 11](../.agent/requirements/requirements.md#requirement-11). Coordinator adds an advisor by GUC email; valid lookup displays the advisor's full name.

Setup and actors: Controlled setup; Coordinator; `/accounts/advisors`; first remove the existing membership for `chronos.advisor-5@guc.edu.eg` (Dr. Tamer Ibrahim), then test adding it back.

| ID         | Steps                                                                      | Expected outcome                                                                              | Result  |
| ---------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------- |
| REQ-011-01 | Look up Advisor 5's email and add the advisor to the active advising list. | Valid GUC email resolves to Dr. Tamer Ibrahim and membership is added.                        | Pending |
| REQ-011-02 | Try an invalid/non-advisor email, then try adding as Administrator.        | Invalid lookup is rejected; Administrator cannot perform Coordinator-only membership changes. | Pending |

### Req 12 — Remove an advisor

Source: [Requirement 12](../.agent/requirements/requirements.md#requirement-12). Coordinator removes an advisor from the advising system by GUC email; prior schedule activity history remains.

Setup and actors: Fresh demo; Coordinator; advisor with existing fixture activity (use Advisor 5 where applicable); `/accounts/advisors`.

| ID         | Steps                                                                                                                                                                            | Expected outcome                                                                          | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------- |
| REQ-012-01 | Record existing advisor/student references, remove membership using the advisor's GUC email, and inspect the active list; use advisor lifecycle tests to inspect stored history. | Advisor is removed from advising membership; the account and prior stored records remain. | Pending |
| REQ-012-02 | Try removing a non-member/invalid email; attempt removal as Administrator.                                                                                                       | No unrelated membership is changed; unauthorized role is rejected.                        | Pending |

### Req 13 — Email advisor membership changes

Source: [Requirement 13](../.agent/requirements/requirements.md#requirement-13). Advisor receives an email when added to or removed from the advising system. Verify delivery by inspecting the actual captured message in Mailpit; membership changes alone do not establish that email passed.

Setup and actors: Fresh demo; Coordinator performs changes for Advisor 5; API mail capture configured and Mailpit open at `http://localhost:8025`.

| ID         | Steps                                                                                                                                                                                                                                                 | Expected outcome                                                                          | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------- |
| REQ-013-01 | Remove the existing Advisor 5 membership as setup, clear/categorize captured messages, then add Advisor 5 by email, then inspect Mailpit for the captured message addressed to `chronos.advisor-5@guc.edu.eg`; verify subject/body indicate addition. | A captured addition email is present for the advisor and describes the membership change. | Pending |
| REQ-013-02 | Remove Advisor 5, then inspect Mailpit for a separate captured message to the same address indicating removal.                                                                                                                                        | A captured removal email is present and describes the membership change.                  | Pending |

### Req 14 — Assign or reassign advisor

Source: [Requirement 14](../.agent/requirements/requirements.md#requirement-14). Coordinator assigns/reassigns advisors to advising students; reassignment preserves schedule, requests, plans and advisor history.

Setup and actors: Fresh demo; Coordinator; use `64-10003` and two active advisors. Record the schedule and existing references before reassignment; use integration fixtures for preservation of records not available through current UI workflows.

| ID         | Steps                                                                                                                              | Expected outcome                                                                                           | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------- |
| REQ-014-01 | Assign `64-10003` to an advisor, then reassign to a second active advisor. Inspect profile and records captured before the change. | New assignment is shown; schedule, requests, plans and previous advisor history remain.                    | Pending |
| REQ-014-02 | Attempt assignment as Administrator and attempt to assign to a non-member/inactive advisor.                                        | Unauthorized or invalid assignment is rejected without changing the current assignment or student records. | Pending |

### Req 15 — View assigned advisor

Source: [Requirement 15](../.agent/requirements/requirements.md#requirement-15). Advising Student sees the assigned advisor's name and GUC email.

Setup and actors: Fresh demo; `advising-student-2` (`64-10003`) has a known assigned advisor; Coordinator may reassign for the second case.

| ID         | Steps                                                                                       | Expected outcome                                                    | Result  |
| ---------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------- |
| REQ-015-01 | Sign in as `advising-student-2` and inspect Home and `/profile`.                            | Assigned advisor's name and GUC email match the current assignment. | Pending |
| REQ-015-02 | Reassign the student as Coordinator, sign in again as the student, and refresh the profile. | The updated advisor name and email appear.                          | Pending |

### Req 16 — Create academic term and dates

Source: [Requirement 16](../.agent/requirements/requirements.md#requirement-16). Administrator creates a term with term start/end, teaching start/end, advising deadline and normal-student whole-schedule-swap deadline; affected actions must be blocked after their deadline.

Setup and actors: Controlled setup in isolated database; Administrator; `/terms`; choose a disposable academic year/season and dates ordered in `Africa/Cairo`.

| ID         | Steps                                                                           | Expected outcome                                                               | Result  |
| ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------- |
| REQ-016-01 | Create a disposable term with all six required dates in valid order.            | Term is saved and all entered dates appear on the term record.                 | Pending |
| REQ-016-02 | Attempt a duplicate academic year/season and a term with invalid date ordering. | Invalid submissions are rejected and do not create a partial term.             | Pending |
| REQ-016-03 | Try term creation as Coordinator and as a student.                              | Only Administrator can create the term; unauthorized submissions are rejected. | Pending |

### Req 17 — Update academic term and dates

Source: [Requirement 17](../.agent/requirements/requirements.md#requirement-17). Administrator edits the term dates and deadline fields; affected actions are blocked after their applicable deadlines.

Setup and actors: Controlled setup; Administrator; create or select a disposable term at `/terms`; use ordered test dates in `Africa/Cairo`.

| ID         | Steps                                                                                                                                                           | Expected outcome                                             | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------- |
| REQ-017-01 | Edit term start/end, teaching start/end, advising deadline and whole-schedule-swap deadline; save and reopen the term.                                          | Each changed date persists and displays correctly.           | Pending |
| REQ-017-02 | Submit invalid date ordering and a duplicate year/season during an edit.                                                                                        | Edit is rejected without partially changing the saved dates. | Pending |
| REQ-017-03 | Temporarily edit the existing Winter 2026 advising/swap deadline into the past, attempt the governed action as its student, then restore the original deadline. | The action is blocked after the updated deadline.            | Pending |

### Req 18 — Create a course

Workbook behavior: [Req. 18](../.agent/requirements/requirements.md#requirement-18) — administrator creates a catalogue course with code, name, credits, type, faculty/major, recommended semester, season and prerequisites. Electives use the same catalogue.

| ID         | Steps                                                                                                              | Expected outcome                                                            | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------- |
| REQ-018-01 | As Administrator at `/courses`, create a disposable valid CS course with all required fields and one prerequisite. | Course is created with entered catalogue attributes and prerequisite.       | Pending |
| REQ-018-02 | Submit a course with a duplicate code or invalid required field.                                                   | Backend rejects the invalid create and no duplicate/partial course appears. | Pending |

### Req 19 — View catalogue and course details

Workbook behavior: [Req. 19](../.agent/requirements/requirements.md#requirement-19) — administrator browses courses and opens their details, including catalogue attributes and prerequisites.

| ID         | Steps                                                                           | Expected outcome                                                                                                                  | Result  |
| ---------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-019-01 | As Administrator search `/courses` for `MATH 501`, then open its details.       | Catalogue result and detail show code, name, credits, type, faculty/major, semester, season and prerequisites.                    | Pending |
| REQ-019-02 | Try the catalogue read as a student and attempt an administrator-only mutation. | Authenticated catalogue API reads are permitted; the administrator page remains role-specific and student mutations are rejected. | Pending |

### Req 20 — Update a course

Workbook behavior: [Req. 20](../.agent/requirements/requirements.md#requirement-20) — administrator updates an existing catalogue course and its attributes.

| ID         | Steps                                                                                                          | Expected outcome                                                                       | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------- |
| REQ-020-01 | As Administrator edit a disposable, unreferenced course’s name, credits and prerequisites; save and reopen it. | Edited values persist in catalogue details.                                            | Pending |
| REQ-020-02 | Attempt an update that duplicates another course code or changes a course referenced by an offering/template.  | Invalid or reference-breaking update is rejected and the stored course remains intact. | Pending |

### Req 21 — Delete a course

Workbook behavior: [Req. 21](../.agent/requirements/requirements.md#requirement-21) — administrator removes a course from the catalogue.

| ID         | Steps                                                                      | Expected outcome                                               | Result  |
| ---------- | -------------------------------------------------------------------------- | -------------------------------------------------------------- | ------- |
| REQ-021-01 | As Administrator delete a disposable course with no references.            | Course disappears from catalogue and detail lookup.            | Pending |
| REQ-021-02 | Attempt to delete a course referenced by an offering or schedule template. | Backend rejects deletion and existing references remain valid. | Pending |

### Req 22 — Create an offering and slots

Workbook behavior: [Req. 22](../.agent/requirements/requirements.md#requirement-22) — administrator creates a term offering with instructors, eligible major/semester groups, and lecture, tutorial and lab slots; unpublished offerings cannot be scheduled.

| ID         | Steps                                                                                                                               | Expected outcome                                                                                                                    | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-022-01 | As Administrator at `/offerings`, create a disposable term offering with instructor, eligible group and lecture/tutorial/lab slots. | Offering and each slot persist with group number, day, time, room and capacity; assigned and remaining counts are shown/calculated. | Pending |
| REQ-022-02 | Create a draft offering, then inspect schedule/template creation options for that course.                                           | Draft is not available as a schedulable published offering.                                                                         | Pending |
| REQ-022-03 | Try overlapping or otherwise invalid slot data.                                                                                     | Backend rejects the conflict/invalid values without partial creation.                                                               | Pending |

### Req 23 — View offerings and slot details

Workbook behavior: [Req. 23](../.agent/requirements/requirements.md#requirement-23) — administrator filters offerings by academic term and opens full offering/slot details.

| ID         | Steps                                                                     | Expected outcome                                                                                           | Result  |
| ---------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------- |
| REQ-023-01 | As Administrator at `/offerings`, select Winter 2026 and open `MATH 501`. | Offering detail shows term, instructors, eligible groups, publication state and all slots.                 | Pending |
| REQ-023-02 | Inspect each slot’s capacity fields.                                      | Slot shows type, group, day, start/end, room, maximum and assigned counts, and calculated remaining seats. | Pending |

### Req 24 — Duplicate offerings between terms

Workbook behavior: [Req. 24](../.agent/requirements/requirements.md#requirement-24) — copy offerings and slot structures from a prior season into an existing target term as unpublished drafts, skip existing target offerings, recalculate capacity, flag conflicts, and exclude enrollment/schedule/request/history state.

| ID         | Steps                                                                                            | Expected outcome                                                             | Result   |
| ---------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | -------- |
| REQ-024-01 | Duplication is listed as Sprint 2 and no offering-duplication route or UI action is implemented. | Deferred; do not attempt to treat manual recreation as duplication coverage. | Deferred |

### Req 25 — Update an offering or slot

Workbook behavior: [Req. 25](../.agent/requirements/requirements.md#requirement-25) — administrator edits an offering or its lecture/tutorial/lab slots without timetable conflicts or capacity below current assignments.

| ID         | Steps                                                                                                                       | Expected outcome                                                                                      | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------- |
| REQ-025-01 | As Administrator edit a disposable offering’s eligible group/instructor or an unassigned slot’s room/time; save and reopen. | Valid changes persist and slot details reflect the new values.                                        | Pending |
| REQ-025-02 | Try a conflicting slot time or lower capacity below assigned count on an assigned slot.                                     | Backend rejects the invalid update; counts, schedule references and prior slot data remain unchanged. | Pending |

### Req 26 — Delete an offering or slot

Workbook behavior: [Req. 26](../.agent/requirements/requirements.md#requirement-26) — administrator deletes offerings or slots, while assigned records must first be moved or removed.

| ID         | Steps                                                                                                                                         | Expected outcome                                                                                  | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| REQ-026-01 | Delete a disposable unassigned slot, then its unassigned offering.                                                                            | Selected records are removed and unrelated records remain.                                        | Pending |
| REQ-026-02 | Attempt to delete a slot/offering referenced by assigned students.                                                                            | Backend rejects deletion; assignments and capacity accounting stay consistent.                    | Pending |
| REQ-026-03 | As Administrator, delete the last required lecture, tutorial or lab slot from a published disposable offering; then retry after unpublishing. | Published deletion is rejected without changing slots or revision; the draft slot can be removed. | Pending |

### Req 27 — Publish and unpublish offerings

Workbook behavior: [Req. 27](../.agent/requirements/requirements.md#requirement-27) — administrator controls publication; only published offerings are available for scheduling, and unpublishing cannot invalidate active or processed schedules.

| ID         | Steps                                                                             | Expected outcome                                                                                  | Result  |
| ---------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| REQ-027-01 | Publish a valid disposable draft, then inspect template creation options.         | Offering becomes published and its valid slots become available for scheduling/template creation. | Pending |
| REQ-027-02 | Unpublish an unused offering and inspect creation options again.                  | Offering becomes unavailable for scheduling.                                                      | Pending |
| REQ-027-03 | Attempt to unpublish an offering referenced by a processed/review-ready schedule. | Backend blocks the change and preserves the active schedule.                                      | Pending |

### Req 28 — Create a standard schedule template

Workbook behavior: [Req. 28](../.agent/requirements/requirements.md#requirement-28) — coordinator creates a normal-student template for a term, major, semester and study group.

| ID         | Steps                                                                                                                                    | Expected outcome                                                                                  | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| REQ-028-01 | As Coordinator at `/schedule-templates`, create a disposable template using published offering slots for each required course/component. | Template is saved for the selected term, major, semester and group with the selected assignments. | Pending |
| REQ-028-02 | Try creation with a draft/unpublished offering, missing required assignment or invalid slot combination.                                 | Backend rejects invalid template creation and no partial template is saved.                       | Pending |

### Req 29 — Update a standard schedule template

Workbook behavior: [Req. 29](../.agent/requirements/requirements.md#requirement-29) — coordinator edits a standard template by term, major, semester and study group.

| ID         | Steps                                                                                                              | Expected outcome                                                                   | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ------- |
| REQ-029-01 | As Coordinator edit the fresh Winter 2026 Group 2 template before assignment; save a valid slot change and reopen. | Updated assignment persists.                                                       | Pending |
| REQ-029-02 | After assigning a student to that template, attempt another template edit.                                         | Backend rejects edits to a referenced template and preserves the student schedule. | Pending |

### Req 30 — Assign or reassign a normal student

Workbook behavior: [Req. 30](../.agent/requirements/requirements.md#requirement-30) — coordinator assigns a normal student to a standard group; processed schedule comes from that group’s published template.

| ID         | Steps                                                                                                                    | Expected outcome                                                                                                   | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------- |
| REQ-030-01 | In fresh fixtures, first edit the unreferenced Group 2 template as Coordinator, then assign `normal-student` to Group 2. | Student receives a processed schedule sourced from the selected published template.                                | Pending |
| REQ-030-02 | Retry the same assignment, then reassign to a different valid group.                                                     | Repeated identical assignment is idempotent; valid reassignment updates the student’s group/schedule consistently. | Pending |
| REQ-030-03 | Attempt assignment as Administrator or assign a student who is not a Normal Student.                                     | Backend role/type guard rejects the assignment.                                                                    | Pending |

### Req 31 — View a student’s weekly schedule

Workbook behavior: [Req. 31](../.agent/requirements/requirements.md#requirement-31) — weekly schedule shows course code/name, lecture/tutorial/lab times and locations, and days off, with visibility based on role and workflow state.

| ID         | Steps                                                                                                                                           | Expected outcome                                                                                                                                                                                                                                                        | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-031-01 | As Normal Student view `/timetable`; then inspect an advising student’s processed schedule as that student and as assigned Advisor/Coordinator. | Each authorized actor sees the weekly calendar, course details and days off.                                                                                                                                                                                            | Pending |
| REQ-031-02 | Sign in separately as primary advising student, students 2 through 10, and inspect `/timetable`; as Advisor inspect students 3 and 8.           | Own schedules are visible for primary, 2, 7, 9 and 10; 3 (incomplete), 4 (reopened), 5 (absent), 6 (private) and 8 (stale) disclose no hidden assignments. A valid review release remains visible in pending approval (7). Staff can inspect permitted drafts/blockers. | Pending |
| REQ-031-03 | As a student try to read a peer schedule; as Administrator inspect a schedule.                                                                  | Peer access is denied; Administrator has read-only access.                                                                                                                                                                                                              | Pending |

### Req 32 — View registered courses and credit hours

Workbook behavior: [Req. 32](../.agent/requirements/requirements.md#requirement-32) — normal and advising students see registered courses, each course’s credits, and total registered credits.

| ID         | Steps                                                                                                   | Expected outcome                                                                                         | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------- |
| REQ-032-01 | As Normal Student and as Advising Student inspect the registered course summary for their own schedule. | Each registered course and its catalogue credit hours are shown; total equals the sum of listed credits. | Pending |
| REQ-032-02 | As either student attempt to view another student’s registered-credit summary.                          | Backend denies access to another student’s registration details.                                         | Pending |

### Req 33 — View registered course slot details

Workbook behavior: [Req. 33](../.agent/requirements/requirements.md#requirement-33) — normal and advising students select a registered course to view its assigned lecture/tutorial/lab details.

| ID         | Steps                                                                                                                                                     | Expected outcome                                                                                       | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------- |
| REQ-033-01 | As Normal Student select a registered course in `/timetable`; repeat as Advising Student.                                                                 | Selected course shows its assigned lecture, tutorial and lab groups with weekly time/location details. | Pending |
| REQ-033-02 | As Normal Student select CSEN 502; inspect its two lecture meetings. Use a controlled course without an optional component for the absent-component case. | All assigned meetings appear, including both CSEN 502 lectures; no unassigned component is fabricated. | Pending |

### Req 34 — View eligible whole-schedule swap destinations

Workbook behavior: [Req. 34](../.agent/requirements/requirements.md#requirement-34) — normal student sees same-term standard groups with an exact matching registered course-code set and each destination’s full weekly schedule.

| ID         | Steps                                                                                                                                                     | Expected outcome                                                                                                                                                   | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| REQ-034-01 | As Normal Student open `/requests` and inspect eligible destination groups.                                                                               | Each destination has the same course-code set, with no extra or missing subjects, and displays its group number and complete weekly lecture/tutorial/lab schedule. | Pending |
| REQ-034-02 | Use controlled disposable templates with an extra/missing course or another term; inspect eligibility through destination-service automated fixtures.     | Ineligible group is absent from the destination list.                                                                                                              | Pending |
| REQ-034-03 | As Advising Student attempt the destination read; as Administrator or Coordinator inspect destinations for the normal student using its returned user ID. | Advising Student is denied; staff can inspect the selected normal student while students can inspect only themselves.                                              | Pending |

### Req 35 — Submit a whole-schedule swap request

Source: [Requirement 35](../.agent/requirements/requirements.md#requirement-35) (Sprint 2 behavior already exposed by the current API). Actor: Normal Student. Controlled setup: retain Group 1, and have Administrator temporarily move the existing Winter 2026 swap deadline into the future. Restore the original Cairo deadline afterward.

| ID         | Steps                                                                                                                                               | Expected outcome                                                                                                           | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-035-01 | On `/requests`, select eligible Group 2 and submit. Inspect the current-group/current-schedule fields.                                              | Request is created; current group and processed schedule are populated by the backend and cannot be edited by the student. | Pending |
| REQ-035-02 | Submit again while the first request is active; try the current group or an ineligible destination in a fresh fixture set.                          | A second active request and invalid destinations are rejected without partial changes.                                     | Pending |
| REQ-035-03 | Restore the expired deadline and submit; exercise exact deadline boundaries in `req35-swap-request.test.ts`. Try submission as an Advising Student. | Expired submission and unauthorized role are rejected; deadline boundary follows the documented rule.                      | Pending |

### Req 36 — View eligible open whole-schedule swap requests

Source: [Requirement 36](../.agent/requirements/requirements.md#requirement-36). Actor: Normal Student on `/requests`; endpoint: `GET /api/requests/swap-requests/eligible`. Use isolated student profiles, schedules, workflows and published templates; candidates must share the same term, registered course set, major and semester so both schedules can validly exchange templates. Do not create synthetic records in a shared environment.

| ID         | Steps                                                                                                                                                                                                                          | Expected outcome                                                                                                                                                                        | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-036-01 | Sign in as a processed Normal Student in Group 1. Create a different processed same-term student in the same major/semester with the exact course-code set, an Open request desiring Group 1, and a complete Group 2 schedule. | The request appears as Anonymous Student with its current group, complete schedule/slot assignments, desired groups, submission date and Open status. No requester identity is present. | Pending |
| REQ-036-02 | Use controlled requests with a different desired group, terminal status, another term, mismatched course set, missing/stale schedule or unreleased workflow.                                                                   | Every ineligible request is omitted. Requests are never returned for a different viewer role; the requester’s name, email, account ID and student ID do not appear in payloads.         | Pending |
| REQ-036-03 | Run `pnpm --filter @chronos/api exec vitest run src/domains/requests/req36-eligible-swap-requests.test.ts`.                                                                                                                    | Isolated tests verify eligibility filters, schedule processing, anonymous response fields and role denial. **Passed 15 October 2026 (5 tests).**                                        | Passed  |

### Req 37 — Complete an eligible open whole-schedule swap request

Source: [Requirement 37](../.agent/requirements/requirements.md#requirement-37). Actor: Normal Student on `/requests`; endpoint: `POST /api/requests/swap-requests/:id/complete`. Use an isolated MongoDB replica set and two processed students in the same term, major and semester with the exact same registered course-code set and compatible published group templates.

| ID         | Steps                                                                                                                                                                         | Expected outcome                                                                                                                                                                                                                                                            | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-037-01 | As the viewer, complete an Open request shown under Available Swap Requests; inspect both schedules, workflow histories and the request record.                               | Request becomes Completed; each student receives the other's group/template and all lecture/tutorial/lab assignments; course registrations are unchanged; both schedules remain processed at new revisions. UI removes the request and refreshes the viewer schedule.       | Pending |
| REQ-037-02 | Try an expired deadline, terminal request, wrong target group, mismatched course set/term, incompatible cohort, missing/unprocessed schedule, and two concurrent completions. | Invalid cases are rejected without partial writes; only one concurrent completion succeeds and the other receives 409; both schedules, workflow actions and request status commit or roll back together.                                                                    | Pending |
| REQ-037-03 | Run `pnpm --filter @chronos/api exec vitest run src/domains/requests/req37-complete-swap-request.test.ts`.                                                                    | Isolated service tests verify transaction start/commit/abort orchestration, exchanged group/template/slot assignments, untouched registered courses, deadline and role checks, and rollback when the conditional Open claim loses a race. Passed 1 November 2026 (4 tests). | Passed  |
| REQ-037-04 | With an Open request from Student 2 and a separate Open request from Student 1, Student 1 completes Student 2's request; inspect both requests.                               | The target request is Completed and all other Open requests from either participant become Withdrawn in the same transaction; a cleanup failure rolls back the request and both schedule changes.                                                                           | Pending |
| REQ-037-05 | Run `pnpm --filter @chronos/api exec vitest run src/domains/requests/req37-stale-open-request-cleanup.test.ts`.                                                               | The cleanup scopes updates to Open requests from both participant profile IDs, passes the completion session, and propagates failures for transaction rollback. Passed 1 November 2026 (3 tests).                                                                           | Passed  |

### Req 38 — View my whole-schedule swap requests

Source: [Requirement 38](../.agent/requirements/requirements.md#requirement-38). Actor: Normal Student on `/requests`. Use a disposable database with requests in more than one status and valid current/destination group templates; do not create synthetic records in a shared environment.

| ID         | Steps                                                                                                                              | Expected outcome                                                                                                                                                                                | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-038-01 | Sign in as a Normal Student, open `/requests`, and inspect requests across Open, Completed, Withdrawn and Expired statuses.        | Only this student's requests appear, each with its submission time, current group schedule, desired group schedule(s), and persisted status.                                                    | Pending |
| REQ-038-02 | Sign in as another Normal Student and inspect the list; then request `GET /api/requests/swap-requests/mine` as a non-student role. | No other student's requests are exposed; non-Normal-Student access is denied.                                                                                                                   | Pending |
| REQ-038-03 | Run `pnpm --filter @chronos/api exec vitest run src/domains/requests/req38-my-swap-requests.test.ts`.                              | Isolated service tests confirm BSON ObjectId requester scoping, populated current/destination template references, response status/date, and role denial. **Passed 15 October 2026 (2 tests).** | Passed  |

### Req 39 — Withdraw my open whole-schedule swap request

Source: [Requirement 39](../.agent/requirements/requirements.md#requirement-39). Actor: Normal Student on `/requests`; the API route is `PATCH /api/requests/swap-requests/:id/withdraw`. Use a disposable database for manual state-transition scenarios.

| ID         | Steps                                                                                                                 | Expected outcome                                                                                                                                                          | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-039-01 | As a Normal Student with an Open request, select **Withdraw** and inspect that request in the history list.           | The request changes to Withdrawn without reloading the page; its Withdraw button is no longer shown.                                                                      | Pending |
| REQ-039-02 | Try the endpoint using another student's request ID, a missing ID, and IDs in Completed, Withdrawn or Expired status. | Another student's request is not disclosed or changed; missing requests return not found; terminal requests are rejected without writes.                                  | Pending |
| REQ-039-03 | Run `pnpm --filter @chronos/api exec vitest run src/domains/requests/req39-withdraw-swap-request.test.ts`.            | Isolated tests verify owner/status constrained updates, terminal-state rejection, invalid IDs, role checks, and the PATCH response. **Passed 15 October 2026 (9 tests).** | Passed  |

### Req 49 — Download or print a processed schedule

Source: [Requirement 49](../.agent/requirements/requirements.md#requirement-49). Fresh demo: Normal Student and `advising-student-2` have processed schedules; primary Advising Student is review-ready.

| ID         | Steps                                                                                                                               | Expected outcome                                                                                                           | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-049-01 | As each processed student, open the timetable and use download and print. Inspect the output.                                       | Output matches the student's processed courses, components, times and locations.                                           | Pending |
| REQ-049-02 | Inspect export controls as the primary review-ready student and as student 5 with no schedule. Attempt to export a peer's schedule. | Unprocessed/absent schedules cannot be presented as processed exports; student access stays limited to their own schedule. | Pending |

### Req 50 — List advising students

Source: [Requirement 50](../.agent/requirements/requirements.md#requirement-50). Actor: Advisor on `/advising`; fresh demo.

| ID         | Steps                                                                             | Expected outcome                                                                                                                            | Result  |
| ---------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-050-01 | Inspect the ten advising students, including students assigned to other Advisors. | All advising students appear, with assigned Advisor, calculated workflow status, blocking step and last update; Normal Student is excluded. | Pending |
| REQ-050-02 | Request `/api/advising/students` as a student or Coordinator.                     | Advisor-only list endpoint rejects unauthorized roles. Coordinator uses its separate roster workflow.                                       | Pending |

### Req 51 — Search advising students

Source: [Requirement 51](../.agent/requirements/requirements.md#requirement-51). Actor: Advisor on `/advising`; fresh demo.

| ID         | Steps                                                                                                                                | Expected outcome                                                                                 | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------- |
| REQ-051-01 | Search separately for `64-10002`, `Mohamed Salah` and the primary advising email. Repeat with a student assigned to another Advisor. | Each search returns the matching advising student across the full advising roster.               | Pending |
| REQ-051-02 | Search for a nonexistent value and for Normal Student `64-10001`; clear the search.                                                  | No unrelated/normal student appears; the empty state is usable and clearing restores the roster. | Pending |

### Req 52 — Filter advising students

Source: [Requirement 52](../.agent/requirements/requirements.md#requirement-52). Actor: Advisor on `/advising`; fresh demo.

| ID         | Steps                                                                                                                  | Expected outcome                                                                                         | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------- |
| REQ-052-01 | Apply Advisor, major, advising reason and schedule-status filters separately, then together with a search; clear them. | Results satisfy every chosen filter; own and other Advisors can be selected; clearing restores the list. | Pending |
| REQ-052-02 | Select pending-request type `mandatory-course-removal`.                                                                | Only `64-10002` and `64-10003` appear. Student 3's approved request does not qualify as pending.         | Pending |
| REQ-052-03 | Choose a combination with no matches and test invalid filter input through the API.                                    | UI shows an empty result without stale rows; invalid API filters are rejected.                           | Pending |

### Req 53 — Open advising student details

Source: [Requirement 53](../.agent/requirements/requirements.md#requirement-53). Actor: any Advisor on `/advising`; fresh demo.

| ID         | Steps                                                                                                                | Expected outcome                                                                                           | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------- |
| REQ-053-01 | Select a student from searched/filtered results, including one assigned to another Advisor.                          | The drawer opens the selected student's permitted academic/advising details, matching the result identity. | Pending |
| REQ-053-02 | Call `/api/advising/students/:id` with the normal student's known user ID, a missing user ID, and as a student role. | Non-advising/missing targets are not exposed; unauthorized actors cannot open staff details.               | Pending |

### Req 54 — View academic history

Source: [Requirement 54](../.agent/requirements/requirements.md#requirement-54). Actors: own Advising Student, Advisor and Coordinator; fresh demo primary student `64-10002`.

| ID         | Steps                                                                                              | Expected outcome                                                                                                                                                                                                                                                                  | Result  |
| ---------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-054-01 | Open `/academic-history` as the student; inspect the same student as Advisor and Coordinator.      | Completed courses with grades, current courses and remaining courses are separated. Advisor, major, GPA, completed hours and semester are shown; remaining courses include credit hours, prerequisites and offering season. Completed fixtures include CSEN 601/B and MATH 501/C. | Pending |
| REQ-054-02 | Inspect a student with a hidden/private schedule; request a peer's history as an Advising Student. | Unreleased draft assignments do not leak into student-facing current courses; peer access is rejected.                                                                                                                                                                            | Pending |

### Req 55 — Select an attended academic year and view transcript

Source: [Requirement 55](../.agent/requirements/requirements.md#requirement-55). Actors: own Advising Student, Advisor and Coordinator; fresh demo.

| ID         | Steps                                                                                                                            | Expected outcome                                                                                                                                                                       | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-055-01 | Select 2024/2025, then 2025/2026; repeat as staff for student 2.                                                                 | Attended years are selectable; 2024/2025 is explicitly empty; 2025/2026 shows the selected student's Winter/Spring records. Changing year does not retain stale results.               | Pending |
| REQ-055-02 | Inspect primary student's Winter 2025 MATH 501; inspect student 7's two makeups and Summer 2026 retakes for students 2, 5 and 6. | Dated first/second makeup outcomes stay under their original attended term; Summer retakes are represented separately; no invented final-grade calculation replaces recorded outcomes. | Pending |
| REQ-055-03 | Request an unattended year, a peer's transcript as a student, and transcript access as Normal Student.                           | Invalid/unattended selection is handled explicitly and access is limited to permitted actors.                                                                                          | Pending |

### Req 56 — Download displayed transcript as PDF

Source: [Requirement 56](../.agent/requirements/requirements.md#requirement-56). Actors: own Advising Student, Advisor and Coordinator; fresh demo plus controlled Unicode PDF fixture.

| ID         | Steps                                                                                                                                  | Expected outcome                                                                                        | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------- |
| REQ-056-01 | Select 2025/2026 and download the PDF; repeat with empty 2024/2025 and as allowed staff.                                               | PDF matches the displayed student and year, including recorded results or an explicit empty transcript. | Pending |
| REQ-056-02 | Attempt a peer's PDF as an Advising Student and a download as Normal Student.                                                          | Unauthorized download is rejected rather than returning another student's document.                     | Pending |
| REQ-056-03 | Run `domains/transcripts/pdf.test.ts` with Unicode names/course names; inspect extracted and rendered output when manually evaluating. | Glyphs render and searchable text retains supported Unicode characters.                                 | Pending |

### Req 57 — Submit or update scheduling preferences

Source: [Requirement 57](../.agent/requirements/requirements.md#requirement-57). Actor: Advising Student on `/scheduling-preferences`. Seeded Winter 2026 advising deadline is 2027-01-31 23:59:59 Africa/Cairo.

| ID         | Steps                                                                                                                                                                                  | Expected outcome                                                                                                                | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-057-01 | Inspect initial empty preferences; save preferred/avoided days and time ranges, groups, desired days off, priorities and a note. Edit, save and refresh.                               | Supported fields and priority order persist for the signed-in student with an update time; preferences remain optional.         | Pending |
| REQ-057-02 | Submit invalid/conflicting input; attempt a peer-targeted write or use a different role.                                                                                               | Backend validation and ownership/role checks reject invalid or unauthorized writes; preferences cannot override academic rules. | Pending |
| REQ-057-03 | As Administrator temporarily move the existing Winter 2026 advising deadline into the past, attempt save, then restore it. Run controlled-clock and concurrent-write preference tests. | After-deadline save is rejected; clock boundaries and persistence are verified automatically.                                   | Pending |

### Req 58 — View student preferences in schedule context

Source: [Requirement 58](../.agent/requirements/requirements.md#requirement-58). Actors: Advisor and Coordinator viewing an advising student at `/timetable?student=<roster user ID>`. The current UI shows preferences in the selected student's read-only weekly timetable. Full draft creation or editing is still unavailable, so these scenarios verify the staff read integration and do not establish the draft-building workflow.

For submitted preferences, start from a fresh demo and sign in as `advising-student-2` before the seeded Winter 2026 advising deadline (31 January 2027, 23:59:59 Africa/Cairo). Use Req57 to submit several valid preference types, including a group from a published offering, rank them, and add a note. The fresh seed has no submitted preferences; do not seed a preference document for these cases.

| ID         | Steps                                                                                                                                                                        | Expected outcome                                                                                                                                                 | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-058-01 | As Advisor, select the student with the saved Req57 preferences on `/timetable`; inspect the current term, each preference type, priority order, note and last-updated time. | The latest current-term submission appears in saved priority order with its note and update time; viewing it does not change the schedule.                       | Passed  |
| REQ-058-02 | As Coordinator, select the same advising student and inspect the preference card.                                                                                            | Coordinator sees the same current-term preference order, note and update time.                                                                                   | Passed  |
| REQ-058-03 | Update or reorder preferences and the note in the student session using Req57. Refresh or reselect the student in the staff session.                                         | The staff view shows the latest saved order, note and timestamp; the previous preference rows are gone.                                                          | Pending |
| REQ-058-04 | As staff, select a fresh-seed advising student who has not submitted preferences.                                                                                            | The card shows an empty, non-blocking state and no preferences from another student; the existing weekly timetable remains visible.                              | Passed  |
| REQ-058-05 | Clear an existing preference set through Req57 by saving an empty preference list, then refresh or reselect the student in the staff session.                                | No old preference rows remain; the cleared state is non-blocking and retains the latest update time.                                                             | Pending |
| REQ-058-06 | With a preference card open, stop the API and retry; restart the API and retry again.                                                                                        | The card reports a recoverable load error and retry loads the selected student's current preferences without exposing data from the previously selected student. | Pending |

Browser evidence, 11 October 2026: fictional primary student submitted day, time, published-group and day-off priorities with a note; Advisor and Coordinator saw their ranking and Cairo update time (REQ-058-01/02). Advisor selected the unsubmitted second student and its processed timetable stayed visible (REQ-058-04). Coordinator selecting a Normal Student and Administrator selecting an Advising Student saw no restricted card. Manual refresh of the unchanged submission worked. Reordered-submission refresh, clearing, and API outage/recovery browser cases remain Pending. Screenshot: [staff preferences](screenshots/08-staff-scheduling-preferences.jpg). Full draft creation/editing remains outside these read-only checks.

Automated Req58 coverage passed in the 11 October 2026 feature verification (822 API and 192 web tests; no skips). The Mongo persistence integration verifies a staff read of the latest persisted revision and order, update time, post-deadline read without writes, and isolation after the student's current term changes. The route/service tests verify Advisor and Coordinator access and empty preferences; web tests cover the staff card, normal-student omission, ranked rendering, empty state and retry behavior. The combined post-merge `pnpm check` also passed on 11 October 2026, Node 24.13.0, MongoDB 8.3 single-member replica set on loopback port 27018: **1,079 tests** (877 API in 65 files and 202 web in 26 files), no skips, formatting, lint, generated contracts, type checks and production builds. The authenticated demo acceptance test submitted all six preference variants, reordered them, verified both staff roles and forbidden roles, and compared the nonempty schedule before/after. The earlier 1,046-test record above remains the pre-merge demo verification baseline.

### Req 61 — View mandatory-course candidates

Source: [Requirement 61](../.agent/requirements/requirements.md#requirement-61). Actors: Advisor and Coordinator using `/api/advising/students/:id/mandatory-course-candidates`; fresh demo. Academic-course fixtures are synthetic and independent of transcript records.

| ID         | Steps                                                                                                                      | Expected outcome                                                                                                                                                              | Result  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-061-01 | Inspect primary student `64-10002`, then student 2 `64-10003`.                                                             | Two failed CSEN 401 attempts produce one candidate for the primary student; unattended MATH 401 is a candidate for student 2. Pending removal does not exclude either course. | Pending |
| REQ-061-02 | Inspect student 3 `64-10004`, then student 4 `64-10005`.                                                                   | Approved CSEN 401 removal excludes student 3's failed course; student 4 has no candidates.                                                                                    | Pending |
| REQ-061-03 | Repeat candidate reads as Coordinator; try as Normal/Advising Student and use a missing or normal-student target as staff. | Allowed staff receive the correct candidates; unauthorized roles and inappropriate targets disclose no candidate data.                                                        | Pending |

### Req 89 — View wallet balance and transaction history

Source: [Requirement 89](../.agent/requirements/requirements.md#requirement-89). Actor: Advising Student on `/wallet`; fresh demo. These ledger fixtures do not implement payment/deferred-charge workflows.

| ID         | Steps                                                                                                                          | Expected outcome                                                                                                                                     | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-089-01 | Inspect primary and second advising wallets.                                                                                   | Each user's own wallet shows EGP 450, an EGP 1,200 refund credit and EGP 750 payment debit, amounts, Cairo dates and related request/payment labels. | Pending |
| REQ-089-02 | Try the wallet endpoint as other roles; use a controlled isolated fixture with no wallet transactions for an Advising Student. | Other roles are denied; an empty own wallet shows EGP 0 and empty history.                                                                           | Pending |
| REQ-089-03 | Reinitialize the demo; run demo acceptance's wallet preservation check.                                                        | Existing transaction IDs and tester-edited labels survive reruns without duplicate ledger rows.                                                      | Pending |

### Req 128 — Import multiple courses from CSV

Workbook behavior: [Req. 128](../.agent/requirements/requirements.md#requirement-128) — administrator validates required CSV columns/values, sees row-level errors, creates new codes, updates existing codes without duplicates, and imports nothing while any row is invalid.

| ID         | Steps                                                                                                                                                                         | Expected outcome                                                                                                            | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-128-01 | As Administrator at `/courses`, download the CSV template, preview a valid file with a new course and an existing code, then confirm import.                                  | New course is created and existing course is updated once; no duplicate code is created.                                    | Pending |
| REQ-128-02 | Preview a CSV missing a required column or containing invalid field values/prerequisites.                                                                                     | Row-level errors identify invalid rows and block import of every row until corrected.                                       | Pending |
| REQ-128-03 | Correct the file and preview/commit it, then inspect catalogue details.                                                                                                       | Corrected rows import and preserve course attributes, including Unicode names and prerequisites.                            | Pending |
| REQ-128-04 | Obtain a valid preview, change the catalogue in another session, then commit the old preview. Try cyclic prerequisites and unauthorized import; run import transaction tests. | Stale previews require a new preview; cycles and unauthorized writes are rejected; failed import leaves no partial changes. | Pending |

### Req 40 — Request a change to one assigned schedule slot

Source: [Requirement 40](../.agent/requirements/requirements.md#requirement-40). Actor: Advising Student on `/schedule`; use an advising schedule validated and Ready for Student Review with a future advising deadline. These manual cases remain pending until exercised against the application and isolated database.

| ID         | Setup and steps                                                                                                     | Expected outcome                                                                                                                                            | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-040-01 | Select one assigned lecture, tutorial or lab slot and submit a preference note mentioning a preferred group or day. | A Pending request is created for that course, component and exact current slot; the note is stored and the displayed schedule assignments remain unchanged. | Pending |
| REQ-040-02 | Submit a request for an assigned slot without entering a preference note.                                           | The request is created with an empty note; no schedule assignment is changed.                                                                               | Pending |
| REQ-040-03 | Try the request endpoint as a Normal Student, Advisor, Coordinator and Administrator.                               | Only the Advising Student role is allowed; other roles receive 403 and create no request.                                                                   | Pending |
| REQ-040-04 | Try submission with an advising schedule in Draft, Change Request Pending, Processed or Reopened state.             | The request is rejected because the current schedule is not strictly Ready for Student Review; no request or slot assignment changes.                       | Pending |
| REQ-040-05 | Submit with the advising deadline already passed, then repeat at the exact deadline instant.                        | After the deadline the request is rejected with 403; at the deadline instant it remains allowed according to the inclusive deadline rule.                   | Pending |
| REQ-040-06 | Submit an unknown current-slot ID or mismatch the slot's course/component type.                                     | The request is rejected with 400 and no request is stored.                                                                                                  | Pending |

The isolated REQ-40 API and web tests pass locally; they do not establish the manual database/browser results above. The standard demo seed now sets the advising deadline to 31 January 2027, so rerun `pnpm demo:init` before positive manual testing if the database still has the old deadline.

**Duplicate Pending follow-up, 13 November 2026.** Setup: isolated replica-set database, fictional Advising Student with a review-ready schedule and an open advising deadline. The same-slot restriction is the user's requested follow-up to REQ-40; different slots may still have independent requests. Existing test files were not changed.

| ID         | Steps                                                                                                                         | Expected outcome                                                                                               | Result                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| REQ-040-07 | Submit the same slot twice, changing the optional note or schedule revision on the second attempt.                            | One Pending request; the second POST returns 409 and the dialog explains how to withdraw the existing request. | Passed: database/HTTP tests and live browser, 13 Nov 2026                         |
| REQ-040-08 | Submit the same slot concurrently three times.                                                                                | Exactly one creation succeeds; the other calls return 409.                                                     | Passed: replica-set concurrency test, 13 Nov 2026                                 |
| REQ-040-09 | Submit different assigned components, or use different students for the same slot.                                            | Independent requests are accepted.                                                                             | Passed: replica-set tests, 13 Nov 2026                                            |
| REQ-040-10 | Resolve the existing request to Approved, Rejected or Withdrawn; submit again if the slot is still assigned and review-ready. | A terminal request does not block a new Pending request; all creation rules still apply.                       | Passed: replica-set tests; Withdrawn reuse also exercised in browser, 13 Nov 2026 |
| REQ-040-11 | Start with legacy duplicate Pending records and submit again.                                                                 | No extra duplicate is stored; the existing records remain intact.                                              | Passed: replica-set test, 13 Nov 2026                                             |

### Req 41 — View my slot-change requests and responses

Source: [Requirement 41](../.agent/requirements/requirements.md#requirement-41). Actor: Advising Student on `/schedule`; requests are scoped to the signed-in student's profile. The stored current slot and course are displayed with each request; Approved requests include their replacement slot. Manual cases remain pending until exercised against an isolated database and the running app.

| ID         | Setup and steps                                                                                                                 | Expected outcome                                                                                                                         | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-041-01 | Sign in as an Advising Student with Pending, Approved, Rejected and Withdrawn requests; open `/schedule`.                       | Each request shows its course, component, current slot, submitted date and status; preference and response notes are shown when present. | Pending |
| REQ-041-02 | Include an Approved request with a replacement slot and another student's request in the fixture; sign in as the first student. | The approved replacement slot is displayed, and no request belonging to the other student appears.                                       | Pending |
| REQ-041-03 | Sign in as a Normal Student, Advisor, Coordinator and Administrator; request the endpoint.                                      | Only Advising Students receive the request list; other roles receive 403.                                                                | Pending |
| REQ-041-04 | Sign in as an Advising Student with no slot-change requests.                                                                    | The page shows an empty state without exposing another student's data.                                                                   | Pending |
| REQ-041-05 | Create requests with distinct timestamps, course codes and notes; reload the page and retry after a read failure.               | Requests appear newest first with course/current-slot details; errors offer retry without hiding previously loaded data.                 | Pending |

The isolated REQ-41 API service/route tests and web panel tests pass locally. The original manual cases above retain their recorded status. On 13 November 2026, the Draft follow-up below was exercised with a real Better Auth session and disposable data; [the refreshed screenshot](screenshots/09-slot-change-draft-history.jpg) records that state.

| ID         | Steps                                                                                                                               | Expected outcome                                                                                        | Result                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| REQ-041-06 | Keep existing requests, return the schedule to Draft, and open `/schedule`; also test no-schedule and no-current-term availability. | History remains accessible without exposing unreleased assignments. Request Change remains unavailable. | Passed: Draft live browser; all three states in new component tests, 13 Nov 2026 |

### Req 42 — Withdraw my pending slot-change request

Source: [Requirement 42](../.agent/requirements/requirements.md#requirement-42). Actor: Advising Student on `/schedule`. The withdrawal endpoint is owner-scoped and atomically changes only a Pending request to Withdrawn. Manual cases remain pending until exercised against an isolated database and the running app.

| ID         | Setup and steps                                                                                       | Expected outcome                                                                                                      | Result  |
| ---------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-042-01 | Sign in as the owner and withdraw a Pending slot-change request using the row's Withdraw button.      | The endpoint returns 200 with status Withdrawn; the request row updates immediately and the button disappears.        | Pending |
| REQ-042-02 | Repeat the withdrawal for the same request; separately try Approved, Rejected and Withdrawn requests. | Each terminal request is rejected with 409 and its stored status remains unchanged.                                   | Pending |
| REQ-042-03 | Sign in as another Advising Student and submit the first student's request ID.                        | The endpoint returns 404 without revealing or changing the other student's request.                                   | Pending |
| REQ-042-04 | Try the endpoint as a Normal Student, Advisor, Coordinator and Administrator.                         | Only Advising Students can use the endpoint; other roles receive 403.                                                 | Pending |
| REQ-042-05 | Send a malformed request ID, then simulate a review changing Pending before the conditional update.   | Invalid IDs return 400; if the status changes concurrently, withdrawal returns 409 and does not overwrite the review. | Pending |

The isolated REQ-42 API service/route and web tests verify ownership, terminal-state rejection, concurrent status protection and pending-only UI behavior. The original manual cases above retain their recorded status; the new Draft case below was exercised on 13 November 2026.

| ID         | Steps                                                                           | Expected outcome                                                                                  | Result                                                   |
| ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| REQ-042-06 | As the owner, withdraw an existing Pending request while the schedule is Draft. | Withdrawal succeeds, the status changes to Withdrawn without a reload, and the button disappears. | Passed: live browser and new component test, 13 Nov 2026 |

**Validation for these fixes, 13 November 2026:** `pnpm check` passed 970 API and 275 web tests, with the replica set enabled and no skips, plus formatting, lint, types and both builds. Local runs used `VITEST_MAX_WORKERS=4`. The Draft page was checked at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900; no page-level horizontal overflow remained after removing the body's fixed minimum width. The duplicate-error dialog was checked at 320 px with keyboard navigation and focus restoration on Cancel. 200% zoom, OS reduced motion, screen-reader/device checks and remote CI remain Pending.

### Req 43 — View advising-student slot-change requests

Source: [Requirement 43](../.agent/requirements/requirements.md#requirement-43). Actor: Advisor or Coordinator on `/slot-change-requests`. The endpoint returns requests for assigned advising students to an Advisor and all advising-student requests to a Coordinator. Student name/ID and course details are included for the list; manual database/browser checks remain pending.

| ID         | Setup and steps                                                                                                                    | Expected outcome                                                                                                                              | Result  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-043-01 | Sign in as an Advisor with assigned and unassigned advising students that have slot-change requests; open `/slot-change-requests`. | Requests from assigned students appear with name, student ID, course, component, current slot, status and submission date; others are absent. | Pending |
| REQ-043-02 | Sign in as a Coordinator and open `/slot-change-requests` with requests from multiple Advisors' students.                          | Requests across the advising-student population appear, newest first, with populated student and course details.                              | Pending |
| REQ-043-03 | Sign in as an Advisor with no assigned advising students; open `/slot-change-requests`.                                            | A clear assigned-student empty state appears, and no request from another Advisor is returned.                                                | Pending |
| REQ-043-04 | Request the staff list as a Normal Student, Advising Student and Administrator.                                                    | Each role receives 403; no request data is returned.                                                                                          | Pending |
| REQ-043-05 | Use requests in Pending, Approved, Rejected and Withdrawn states, including a response and approved replacement slot.              | Each status is readable; response text and the approved replacement slot appear when present.                                                 | Pending |
| REQ-043-06 | Simulate an API failure, then retry; inspect the page at phone, tablet and desktop widths and with keyboard navigation.            | Error recovery is available, the empty/loading states remain understandable, and all request details remain reachable.                        | Pending |

The isolated REQ-43 API service/route tests and page tests cover role access, Coordinator-wide access, Advisor profile scoping, populated list rendering and the Coordinator empty state. They do not establish the manual database/browser outcomes above; the staff-page screenshot and responsive/accessibility review remain pending.

### Req 44 — Search staff slot-change requests

Source: [Requirement 44](../.agent/requirements/requirements.md#requirement-44). Actor: Advisor or Coordinator on `/slot-change-requests`. Search uses the `search` query parameter to match student ID, student name or course code. Advisor results remain limited to their assigned advising students; an Advisor cannot select another Advisor's scope.

| ID         | Setup and steps                                                                                              | Expected outcome                                                                                                  | Result  |
| ---------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------- |
| REQ-044-01 | Sign in as Coordinator; search a known student ID, a student name, and a course code in separate requests.   | Each search returns matching requests and displays the student and course details; unrelated requests are absent. | Pending |
| REQ-044-02 | Sign in as Advisor with assigned and unassigned students; search a name or course code known to both groups. | Only requests from assigned advising students appear, even when the search also matches an unassigned student.    | Pending |
| REQ-044-03 | Search a term with no matches, then enter regex punctuation such as `.*`.                                    | A no-match state is recoverable, and punctuation is treated literally rather than broadening the search.          | Pending |
| REQ-044-04 | Attempt the list route as a Normal Student and send malformed query values as staff.                         | Non-staff receives 403; malformed status, ID, or date filters receive 400 without exposing request data.          | Pending |

The isolated REQ-44/45 API service and route tests cover combined filters, query validation and Advisor-scope enforcement; the web test covers search input and query submission. Manual fixture/database and browser outcomes remain pending.

### Req 45 — Filter staff slot-change requests

Source: [Requirement 45](../.agent/requirements/requirements.md#requirement-45). Actor: Advisor or Coordinator on `/slot-change-requests`. Supported filters are exact status, course ID, Coordinator-only Advisor ID, one Cairo-local `date`, or inclusive Cairo-local `startDate`/`endDate` bounds. Filters can be combined with search. An Advisor's result scope is always derived from the authenticated account.

| ID         | Setup and steps                                                                                                 | Expected outcome                                                                                                                           | Result  |
| ---------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| REQ-045-01 | Sign in as Coordinator and select each request status in turn.                                                  | The list contains only requests with the selected exact status.                                                                            | Pending |
| REQ-045-02 | Sign in as Coordinator and select an Advisor, then a course; repeat with both filters combined.                 | Advisor filtering returns only that Advisor's assigned advising students; course filtering uses the selected course; combined filters AND. | Pending |
| REQ-045-03 | Select a single submission date, then a start/end range spanning multiple dates.                                | Results use the expected Africa/Cairo calendar dates, including the full end date; reversed ranges are rejected with 400.                  | Pending |
| REQ-045-04 | Sign in as Advisor, combine status/course/date with search, and try an Advisor ID belonging to another Advisor. | Normal filters retain assigned-student scoping; selecting a different Advisor is rejected with 403.                                        | Pending |
| REQ-045-05 | Combine filters that have no shared match, then use Clear filters in the page.                                  | Empty results are clear; clearing controls reloads the unfiltered list for the current role.                                               | Pending |

Automated REQ-44/45 tests verify the combined criteria, Cairo date range construction, validation, role scope, controls and clearing behavior. The manually executed scenarios and refreshed staff-page screenshot remain pending.

### Req 48 — Approve or reject a slot-change request

Source: [Requirement 48](../.agent/requirements/requirements.md#requirement-48). Setup: a replica set, fictional Advising Students with validated review-ready schedules and Pending requests, their assigned Advisor, another Advisor and a Coordinator. The staff details endpoint supplies exact choices; the review endpoint accepts an Approved decision with `replacementSlotId` or a Rejected decision, plus an optional response note of at most 500 characters. Approval uses one transaction for the request, schedule, workflow and conditional seat writes. Existing tests are unchanged; dedicated tests live in `req48-slot-change-review.*` files.

| ID         | Steps                                                                                                                                | Expected outcome                                                                                                                                          | Result                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| REQ-048-01 | As assigned Advisor, approve an exact lecture, tutorial or lab replacement. Inspect the schedule, workflow, decision and both slots. | Only the identified slot changes; old/new counts change by -1/+1, courses and other assignments are preserved, and the new revision remains review-ready. | Pending manual; automated coverage added                  |
| REQ-048-02 | As Coordinator, reject a Pending request, with and without a response note.                                                          | Decision and optional note persist, replacement is null, and schedule/seat assignments do not change.                                                     | Pending manual; automated coverage added                  |
| REQ-048-03 | Attempt approval with a clashing/full slot, wrong component/session, stale snapshot or processed schedule.                           | 400/409 rejects the operation and no partial update is committed.                                                                                         | Pending manual; automated coverage added                  |
| REQ-048-04 | Concurrently approve two students for one remaining seat; inject a failure at the final request write in an isolated test database.  | Only one final-seat approval commits; a late failure rolls back schedule, workflow and both counters.                                                     | Pending manual; automated replica-set coverage added      |
| REQ-048-05 | Review as another Advisor or student; repeat a decision on Approved, Rejected and Withdrawn records.                                 | Unassigned Advisor receives 404, other roles 403; terminal states receive 409 and remain unchanged.                                                       | Pending manual; automated coverage added                  |
| REQ-048-06 | Submit independent requests for two slots on one schedule; approve the first, then the second from the earlier revision.             | The still-current second slot remains actionable; after the last decision the schedule is still Ready for Student Review until explicitly processed.      | Pending manual; automated coverage added                  |
| REQ-048-07 | Open a result, choose a slot, add a note and approve/reject; simulate a 409 then retry or reject.                                    | The list/detail state updates, terminal actions disappear, unavailable choices are disabled and the response note is retained after a conflict.           | Pending browser; automated UI coverage added              |
| REQ-048-08 | Review at 320×568, 390×844, 768×1024 and 1440×900, 200% zoom, keyboard and reduced motion; capture the running dialog.               | Content and actions remain reachable with focus containment/restoration and no page overflow.                                                             | Pending: browser tool stopped before review or screenshot |

The 13 November 2026 preview used a separate fictional database and a temporary localhost-only server; both were cleaned up after the computer-use tool could not establish the current browser URL. Component tests do not establish the pending live visual/accessibility results. Final command results are recorded in the README Build Status.

**Automated evidence, 13 November 2026:** the final `pnpm check` passed 961 API and 271 web tests with the MongoDB replica set enabled and no skips. REQ-48 contributes 10 [database cases](../apps/api/src/domains/requests/req48-slot-change-review.integration.test.ts), 7 [HTTP/contract cases](../apps/api/src/domains/requests/req48-slot-change-review.routes.test.ts) and 6 [component cases](../apps/web/src/pages/requests/req48-slot-change-review.test.tsx). The automated portions of REQ-048-01–06 Passed; REQ-048-07's component interaction Passed, including focus after success. The manual/browser portions and REQ-048-08 remain Pending.

## Other requirements — deferred workflows

These remaining workbook requirements are outside the currently available end-to-end workflows. Each is listed individually for traceability; none is marked Passed. Create executable test cases when its routes, UI and relevant fixtures ship. Req 24 has its own deferred section above.

| Requirement                                                       | Workbook behavior                                                                                                                                                                                                                                                             | Result / scope                                                                                                                            |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [Req 43](../.agent/requirements/requirements.md#requirement-43)   | view a list of advising-student slot-change requests                                                                                                                                                                                                                          | Implemented: Advisor-assigned and Coordinator-wide request list; automated API/UI coverage added, manual database/browser checks pending. |
| [Req 46](../.agent/requirements/requirements.md#requirement-46)   | view and select an advising-student slot-change request from the displayed search or filter results to open its details                                                                                                                                                       | Supporting staff detail endpoint/dialog implemented with REQ-48; manual visual review remains pending.                                    |
| [Req 47](../.agent/requirements/requirements.md#requirement-47)   | compare the student's current slot with available alternatives, remaining seats and timetable clashes                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 48](../.agent/requirements/requirements.md#requirement-48)   | approve or reject an advising-student slot-change request and provide an optional response note                                                                                                                                                                               | Implemented with dedicated API, replica-set and UI tests; see REQ-048 cases above for manual/browser limits.                              |
| [Req 59](../.agent/requirements/requirements.md#requirement-59)   | view an advising student's advising reason, system-calculated credit-hour allowance, schedule status and bachelor-project eligibility                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 60](../.agent/requirements/requirements.md#requirement-60)   | add the bachelor project to an eligible student's schedule and select whether it will be taken in Winter or Spring                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 62](../.agent/requirements/requirements.md#requirement-62)   | create an open draft schedule for an advising student                                                                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 63](../.agent/requirements/requirements.md#requirement-63)   | select the mandatory courses to include in an advising student's schedule                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 64](../.agent/requirements/requirements.md#requirement-64)   | request the removal of a mandatory course and provide the reason                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 65](../.agent/requirements/requirements.md#requirement-65)   | view a list of mandatory-course removal requests                                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 66](../.agent/requirements/requirements.md#requirement-66)   | search mandatory-course removal requests using a student ID, course code or Advisor's name or GUC email                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 67](../.agent/requirements/requirements.md#requirement-67)   | filter mandatory-course removal requests by Advisor, request status and submission date                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 68](../.agent/requirements/requirements.md#requirement-68)   | view and select a mandatory-course removal request from the displayed search or filter results to open its details                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 69](../.agent/requirements/requirements.md#requirement-69)   | approve or reject a mandatory-course removal request and provide a response note                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 70](../.agent/requirements/requirements.md#requirement-70)   | view the other courses an advising student is eligible to take in the selected term                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 71](../.agent/requirements/requirements.md#requirement-71)   | add an eligible non-mandatory course to an advising student's draft schedule                                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 72](../.agent/requirements/requirements.md#requirement-72)   | remove a non-mandatory course from an advising student's draft schedule                                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 73](../.agent/requirements/requirements.md#requirement-73)   | view the selected, allowed, extra and remaining credit hours while building an advising student's schedule                                                                                                                                                                    | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 74](../.agent/requirements/requirements.md#requirement-74)   | save an advising student's incomplete schedule as a draft and continue editing it later                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 75](../.agent/requirements/requirements.md#requirement-75)   | select a chosen course and view its available lecture, tutorial and lab slots with remaining capacities                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 76](../.agent/requirements/requirements.md#requirement-76)   | assign a student's lecture, tutorial and lab slots for a selected course                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 77](../.agent/requirements/requirements.md#requirement-77)   | change a student's assigned lecture, tutorial or lab slot                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 78](../.agent/requirements/requirements.md#requirement-78)   | remove a student's assigned lecture, tutorial or lab slot                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 79](../.agent/requirements/requirements.md#requirement-79)   | view all validation issues in a draft schedule before processing it                                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 80](../.agent/requirements/requirements.md#requirement-80)   | mark a completed and valid advising schedule as Ready for Student Review                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 81](../.agent/requirements/requirements.md#requirement-81)   | process a valid advising schedule                                                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 82](../.agent/requirements/requirements.md#requirement-82)   | reopen a processed advising schedule and provide a reason                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 83](../.agent/requirements/requirements.md#requirement-83)   | request extra credit hours for an advising student and specify the courses and requested hours                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 84](../.agent/requirements/requirements.md#requirement-84)   | view all extra-hours requests and their details                                                                                                                                                                                                                               | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 85](../.agent/requirements/requirements.md#requirement-85)   | search extra-hours requests using a student ID                                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 86](../.agent/requirements/requirements.md#requirement-86)   | filter extra-hours requests by requesting Advisor, Coordinator decision, settlement option and settlement status                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 87](../.agent/requirements/requirements.md#requirement-87)   | approve or reject an extra-hours request and provide a response note                                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 88](../.agent/requirements/requirements.md#requirement-88)   | view a Coordinator-approved extra-hours request with its courses, credit hours, price per hour, subtotals and total cost                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 90](../.agent/requirements/requirements.md#requirement-90)   | choose to pay an approved extra-hours request now or add its amount to my next university installment                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 91](../.agent/requirements/requirements.md#requirement-91)   | choose my wallet or a third-party payment gateway and pay the approved extra-hours amount now                                                                                                                                                                                 | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 92](../.agent/requirements/requirements.md#requirement-92)   | confirm that the approved extra-hours amount will be added to my next university installment                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 93](../.agent/requirements/requirements.md#requirement-93)   | retry a failed or cancelled third-party gateway payment                                                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 94](../.agent/requirements/requirements.md#requirement-94)   | view and download a payment receipt or deferred-payment confirmation                                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 95](../.agent/requirements/requirements.md#requirement-95)   | view the status and decision history of an extra-hours request                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 96](../.agent/requirements/requirements.md#requirement-96)   | withdraw an extra-hours request before Coordinator approval                                                                                                                                                                                                                   | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 97](../.agent/requirements/requirements.md#requirement-97)   | view my extra-hours payment and deferred-charge history including each record's settlement option and status                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 98](../.agent/requirements/requirements.md#requirement-98)   | view a list of extra-hours financial records                                                                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 99](../.agent/requirements/requirements.md#requirement-99)   | search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 100](../.agent/requirements/requirements.md#requirement-100) | filter extra-hours financial records by date, settlement option and status                                                                                                                                                                                                    | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 101](../.agent/requirements/requirements.md#requirement-101) | view and select an extra-hours financial record from the displayed search or filter results to open its details                                                                                                                                                               | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 102](../.agent/requirements/requirements.md#requirement-102) | refund a paid extra-hours charge or cancel an unpaid deferred charge for an eligible cancelled request                                                                                                                                                                        | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 103](../.agent/requirements/requirements.md#requirement-103) | create a graduation plan and assign every remaining course to the next Winter, Spring or Summer term                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 104](../.agent/requirements/requirements.md#requirement-104) | update a graduation plan that I created while it is still a draft                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 105](../.agent/requirements/requirements.md#requirement-105) | delete a graduation plan that I created while it is still a draft                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 106](../.agent/requirements/requirements.md#requirement-106) | save an unfinished graduation plan as a private draft                                                                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 107](../.agent/requirements/requirements.md#requirement-107) | submit a finalized graduation plan                                                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 108](../.agent/requirements/requirements.md#requirement-108) | request an exit exam for an advising student who has exactly one remaining failed course that cannot be repeated before graduation                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 109](../.agent/requirements/requirements.md#requirement-109) | approve or reject an exit-exam request and provide a response note                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 110](../.agent/requirements/requirements.md#requirement-110) | view submitted graduation plans and their statuses                                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 111](../.agent/requirements/requirements.md#requirement-111) | filter submitted graduation plans by status, Advisor and submission date                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 112](../.agent/requirements/requirements.md#requirement-112) | search submitted graduation plans using a student ID or Advisor's name or GUC email                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 113](../.agent/requirements/requirements.md#requirement-113) | accept or reject a submitted graduation plan and provide a response note                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 114](../.agent/requirements/requirements.md#requirement-114) | view my accepted graduation plan                                                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 115](../.agent/requirements/requirements.md#requirement-115) | view the status and Coordinator response for an exit-exam request submitted for me                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 116](../.agent/requirements/requirements.md#requirement-116) | connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 117](../.agent/requirements/requirements.md#requirement-117) | receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions and exit-exam decisions | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 118](../.agent/requirements/requirements.md#requirement-118) | receive a warning email after remaining on probation for two consecutive semesters                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 119](../.agent/requirements/requirements.md#requirement-119) | receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request                                                                                                                                           | Deferred full workflow; assignment notifications have component coverage, but slot-change submission/withdrawal does not.                 |
| [Req 120](../.agent/requirements/requirements.md#requirement-120) | receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours or financial-reversal request requires action                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 121](../.agent/requirements/requirements.md#requirement-121) | receive reminders before the advising deadline for assigned schedules that remain open                                                                                                                                                                                        | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 122](../.agent/requirements/requirements.md#requirement-122) | view a pending-work dashboard showing every student's workflow status, blocking step and requests awaiting action, grouped by student type, request type and Advisor                                                                                                          | Deferred full dashboard; roster status reads do not establish grouped pending-work coverage.                                              |
| [Req 123](../.agent/requirements/requirements.md#requirement-123) | view the automatically recorded history of schedule processing and reopening actions                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 124](../.agent/requirements/requirements.md#requirement-124) | filter the schedule activity history by action type and date range                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 125](../.agent/requirements/requirements.md#requirement-125) | search the schedule activity history using a student ID or staff member's name or GUC email                                                                                                                                                                                   | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 126](../.agent/requirements/requirements.md#requirement-126) | export the displayed schedule activity history                                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |
| [Req 127](../.agent/requirements/requirements.md#requirement-127) | export filtered extra-hours financial records                                                                                                                                                                                                                                 | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                                    |

## Shared resilience and presentation checks

Apply these checks to each implemented requirement's page and record failures against that requirement's ID.

| ID        | Steps                                                                                                                                         | Expected outcome                                                                                  | Result  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| SHARED-01 | Stop the API while a protected page is open; reload or retry, then restart it.                                                                | Recoverable error/retry behavior; prior-account data is not exposed.                              | Pending |
| SHARED-02 | Run notification, catalogue/offering, schedule assignment, preferences and demo cleanup integration suites from the automated coverage table. | Concurrency and rollback preserve atomic changes and unrelated records; no lost/duplicate writes. | Pending |
| SHARED-03 | Repeat permitted screens at mobile/desktop widths with keyboard navigation, invalid forms and empty/loading/error states.                     | Controls remain accessible, layout usable and errors actionable.                                  | Pending |

## Implemented coverage boundary

The scenarios above cover routes and pages currently present in the client and API: authentication, profiles, notifications, roster/advisor management, academic terms, catalogue/import, offerings, schedule reads/templates/group assignment, single-slot change request submission/history/withdrawal and staff request listing/search/filtering (Req40–45), swap destinations/submission/completion/history/withdrawal, advising roster/history/preferences and mandatory-course candidates, transcripts and wallet balance/history. Req58's staff preference read is implemented in the selected-student schedule context; full draft creation and editing are not. Req37's implementation is present, but its manual transaction/database/browser scenario remains pending. Other workbook behavior without an implemented route/page is recorded as deferred. Finance, coordinator mandatory-course-removal request review (Req. 65–69), graduation planning, exit exams, staff slot-change request selection/review/approval/replacement-slot workflows, extra-hours requests/payment choices, calendar OAuth sync, deadline reminders, schedule processing/reopening/audit export, and duplicated term offerings are not represented as ready-to-run manual scenarios here.

## Controlled setup and coverage limits

Fresh fixtures are sufficient for the implemented read flows and their main academic states. Mutating, negative, empty-state and concurrency scenarios also need the controlled setup or automated suites specified above. A seed alone cannot prove every behavior.

- Only `advising-student-2` has the seeded multi-page inbox (25 total, 12 read and 13 unread); all other demo users have one unread welcome item. The seed creates mixed read state on insertion and `demo:init` preserves subsequent read-state changes.
- Swap destinations and Group 2 are seeded. The standard demo initializer sets both Winter 2026 swap and advising deadlines to 31 January 2027 at 23:59:59 Africa/Cairo; rerun `pnpm demo:init` to refresh these dates on the tagged demo term. A new term alone does not move the student into it.
- Account `advising-student-5` has inactive enrollment, but its login account remains active. Account-status denial therefore needs a separate controlled deactivation.
- There is no seeded future term, unreferenced course, or unassigned offering dedicated to safe CRUD. Use disposable records in the isolated database.
- For empty-state checks, use a nonsense roster/catalogue search, mark the primary advising student's one notice read and select Unread, select transcript year 2024/2025, and open the timetable for student 5. Preferences start without a submitted set; submit and clear a set through Req57 before its deadline when exercising the staff view. Select groups offered to the student's major and semester. All advising wallets deliberately contain rows; the empty-wallet balance of EGP 0 needs a controlled fixture with no transactions, rather than a different-role login (which should be denied).
- For each permitted page, repeat at mobile and desktop widths, exercise keyboard navigation and form errors, and inspect loading, empty and retry states. These presentation checks require browser execution; successful API reads do not establish them.
- Payment, extra-hours decision, request-completion/withdrawal, graduation, exit-exam, and full schedule draft-building/editing workflows remain unavailable for end-to-end demo testing.

### Mobile account access follow-up — 28 October 2026

| Case ID | Setup and steps                                                                              | Expected result                                                                                              | Status                                                                                       |
| ------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| UI-014  | Open mobile navigation for each of the five roles.                                           | Sign out is directly beside account details; no account-menu disclosure is required.                         | Passed in component tests for all five roles; updated authenticated browser capture Pending. |
| UI-015  | Open `/login` at 320 × 568, 390 × 844 and 1440 × 900; follow Forgot password at phone width. | Readable form, one reset entry point, no document-level horizontal overflow, short screens scroll naturally. | Passed in local browser, 28 October 2026. Real-device keyboard and zoom checks Pending.      |

### Students responsiveness follow-up — 28 October 2026

| Case ID | Setup and steps                                                                                                                                                       | Expected result                                                                                                                                | Status                                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-016  | Fictional Coordinator opens Students at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900; opens Mohamed Salah details, closes with Escape, searches Mariam and resets. | Filters fit available space; table scroll is local; details do not squeeze rows; dialog padding is compact; focus returns to selected student. | Passed in browser for inspected states; final density alignment also checked. Other devices, reduced motion and 200% zoom Pending. Replaces the earlier inline-inspector behavior in UI-004. |
| UI-017  | Component test changes workflow while the next roster response is pending, then resolves it empty.                                                                    | Existing results stay mounted with updating feedback; final empty state matches the new filter.                                                | Passed in `RosterPage.test.tsx`; no application mutation.                                                                                                                                    |

### Luna fixes — 28 October 2026

| Case ID | Setup and steps                                                                                                                                      | Expected result                                                                                                                                                 | Status                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| UI-018  | Coordinator opens long student details at 390 × 844, scrolls to bottom, closes using the visible close action.                                       | Compact header/close remains visible; no horizontal overflow; close returns focus to initiating student.                                                        | Passed in running local browser, 28 October 2026.                                              |
| UI-019  | Advisor component opens student details, then Escape; shared Dialog tests exercise timed/repeated dismissal, reduced motion and unmount during exit. | Results remain mounted; native modality is retained through exit; focus restores; pending confirmations resist dismissal; reduced motion dismisses immediately. | Passed in component regressions. Live Advisor role and OS reduced-motion acceptance Pending.   |
| UI-020  | Render actual CourseForm/CoursesPage components with isolated fictional dense data at 320 × 568; inspect session controls and prerequisites.         | Session fields retain usable width and all prerequisite labels remain visible without document overflow.                                                        | Passed in browser component fixture, not a live course-creation workflow. No course submitted. |
| UI-021  | Render WalletPage with isolated fictional query data at 768 × 1024; focus transaction scroller and press ArrowRight.                                 | Named region has visible focus, scrolls horizontally and preserves the resulting-balance column and financial references.                                       | Passed in browser component fixture; live Student role/device acceptance Pending.              |

### Dialog scrollbar stability — 28 October 2026

| Case ID | Setup and steps                                                                                                                                                         | Expected result                                                                                | Status                                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| UI-022  | Open the populated Coordinator roster on a desktop with a classic scrollbar. Record heading/main left positions and fixed-header width, open details, close and repeat. | Modal scroll locking does not shift background geometry; scrolling and focus recover on close. | Passed for the inspected Brave desktop configuration, 28 October 2026; other browsers and overlay scrollbars Pending. |
