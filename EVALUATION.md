# Chronos project evaluation walkthrough

Use this as the presenter script for every case in [the acceptance checklist](docs/test-scenarios.md#tests-by-requirement). Prepared from the current source on **14 October 2026**. Every case gives the account, UI starting point, ordered actions and expected result. The existing case IDs remain the evidence reference; this document does not record a new browser pass. Keep results in the checklist, distinguishing UI evidence, API evidence and automated tests. Deferred requirements have no working UI walkthrough.

## Before the evaluation

1. Complete [Installation](README.md#start-locally). Use Node 24, pnpm 11, MongoDB replica set and Mailpit. Follow the [isolated database setup](docs/test-scenarios.md#how-to-run-against-an-isolated-database), choose a local demo password and run pnpm demo:init and pnpm dev against the same chronos_scenarios URI. Do not run cleanup against the team's shared database.
2. Open http://localhost:5173 and http://localhost:8025. Use separate browser profiles for staff and students; ordinary tabs in the same browser profile share login cookies. Check each window's displayed name/role before every mutation.
3. Keep the chosen seed password locally. The emails below all use that password unless you reset one. The Coordinator password-reset demo changes its password; run it last or track the replacement locally. Enrollment-inactive student 5 still has an active login account.
4. Rehearse date-dependent actions. Winter 2026 swap deadline was **10 October 2026, 23:59:59 Cairo**, so positive swap submission is currently blocked. Its advising deadline is **15 October 2026, 23:59:59 Cairo**. Use setup D in the isolated database if the evaluation happens after either deadline.
5. Preserve clean states between demonstrations. demo:init preserves changes, passwords and read notices. Follow the stop → demo:delete → demo:init → restart procedure in the checklist to reset tagged fixtures. UI-created evaluation courses/terms/offerings are untagged and may remain; delete disposable offerings before courses, use a new unused evaluation code/year if needed, or start a separate disposable database and seed it. Do not assume delete/init resets untagged records.
6. Keep two fixture passes: a clean Group 1 pass for swap destinations/submission; a separate pass for template edits/group assignment. Assigning Omar to Group 2 first invalidates the Group 1 swap setup. Capture the roster's changed workflow after mutations, but do not treat seeded statuses as proof of deferred transitions.

## Accounts to log in with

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

Account keys used below resolve to the exact emails in this table. For example, “advisor” means chronos.advisor@guc.edu.eg; “advising-student-2” means chronos.advising-student-2@student.guc.edu.eg. Always click header **Sign out** before switching identities in the same browser profile, then enter the new email/password on **Sign In**.

## Where to go in the UI

Every route below is relative to http://localhost:5173. Use the bottom navigation; on small screens scroll its dock sideways. A route can also be entered in the address bar for a direct-access check.

| Feature                             | Click path                                                                                    | Route                           | Presenting account                                               |
| ----------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------- |
| Sign in / password reset            | Sign In → Forgot password?                                                                    | /login / /reset-password        | Any role; coordinator for reset                                  |
| Own profile                         | Home → profile card “View full profile”                                                       | /profile                        | All roles                                                        |
| Notifications                       | Header bell                                                                                   | /notifications                  | All roles; student 2 for pagination                              |
| All-student roster / details        | Students → search/filter → student row                                                        | /roster                         | Coordinator / Administrator; Advisor sees advising students only |
| Account activation                  | Students → Dina row → Deactivate / Activate                                                   | /roster                         | Administrator                                                    |
| Advisor membership                  | Advisors → Look up account → Add advisor; active row → Remove                                 | /accounts/advisors              | Coordinator                                                      |
| Advisor assignment                  | Students → advising student row → Assign or reassign advisor                                  | /roster                         | Coordinator                                                      |
| Academic terms                      | Terms → create form / existing term Edit                                                      | /terms                          | Administrator                                                    |
| Course catalogue / import           | Courses → Create Course / View course details / Import Courses from CSV                       | /courses                        | Administrator                                                    |
| Offerings / slots                   | Offerings → academic term → course row                                                        | /offerings                      | Administrator                                                    |
| Templates / group assignment        | Templates → Create template / Schedule template selector                                      | /schedule-templates             | Coordinator                                                      |
| Weekly calendar                     | Timetable; staff can select a student or use drawer link                                      | /timetable                      | Students and permitted staff                                     |
| Registered courses / slot inspector | Schedule → My Registered Courses → course row                                                 | /schedule                       | Normal / Advising Student                                        |
| Swap destinations / submission      | Swaps → destination preview → select group → Submit swap request                              | /requests                       | Normal Student; Coordinator / Administrator inspect destinations |
| Processed schedule export           | Timetable → Download CSV / Print / Save PDF                                                   | /timetable / /timetable/print   | Student with processed schedule                                  |
| Advising roster                     | Advisees → search/filter → student row                                                        | /advising                       | Advisor                                                          |
| Academic history                    | History; staff drawer → View academic history                                                 | /academic-history               | Own Advising Student / Advisor / Coordinator                     |
| Transcript / PDF                    | Transcript → Academic year → Download Official Transcript PDF; staff drawer → View transcript | /transcript                     | Own Advising Student / Advisor / Coordinator                     |
| Student preferences                 | Preferences → Add preference → Submit / Update preferences                                    | /scheduling-preferences         | Advising Student                                                 |
| Staff preference view               | Student drawer → View weekly timetable → Scheduling preferences                               | /timetable?student=<account-id> | Advisor / Coordinator                                            |
| Mandatory candidates                | Advisees or Students → advising student row → Mandatory course candidates                     | /advising / /roster             | Advisor / Coordinator                                            |
| Wallet ledger                       | Wallet                                                                                        | /wallet                         | Advising Student                                                 |

The student drawer links choose the actual account ID automatically. Never put the university ID such as 64-10003 into an account-ID query or API path. Administrators can read schedules but have no advisor assignment, mandatory-candidate or staff-preference controls.

## Suggested presentation order

| Pass                                 | Account order                                                                          | Show                                                                                                                | Case families                        |
| ------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 1: student reads                     | Normal Student → Advising Student 2 → primary Advising Student → hidden-state students | Profile, notifications, calendar, course inspector, exports, history, transcript, wallet                            | Req 1, 3–5, 15, 31–33, 49, 54–56, 89 |
| 2: advising consultation             | Advising Student 2 → Advisor → Coordinator                                             | Save/reorder preferences, read current preferences, advising roster/search/filter, mandatory candidates, assignment | Req 50–58, 61, 6–9, 14–15            |
| 3: membership and account controls   | Coordinator → Administrator → affected student                                         | Advisor add/remove and actual Mailpit messages; account deactivate/reactivate                                       | Req 10–13                            |
| 4: isolated administration           | Administrator → Coordinator                                                            | Disposable term/course/offering CRUD, publish guards, CSV import and template creation                              | Req 16–28, 128                       |
| 5: fresh normal-student swap         | Administrator for deadline → Normal Student → staff read                               | Exact destination course set, Group 2 preview, one successful submission, duplicate/deadline denial                 | Req 34–35                            |
| 6: separate template-assignment pass | Coordinator → Normal Student                                                           | Group 2 edit, assignment, repeat assignment, reassignment and referenced-template guard                             | Req 29–30                            |
| 7: reset and validation              | Coordinator in two browser profiles; terminal                                          | Email OTP reset, old session/password denial, resilience and automated-only cases                                   | Req 2, SHARED-01–03                  |

This order is a feature tour. The numbered cases below are the full acceptance script; repeat the required account/fixture variations to cover them all.

## Controlled setup recipes

### D: open or close the existing Winter 2026 deadlines

1. As administrator click **Terms**, identify **Winter 2026 — 2026/2027**, then its **Edit** control. Record both original deadline values before changing them. Date inputs represent Africa/Cairo wall time.
2. For positive demos on 14 October 2026, set the swap deadline to 20 October 2026 at 23:59 and, if needed, advising deadline to the same future time. For later evaluations choose a still-future date inside the saved term range; extend term/teaching dates consistently only in the isolated database if necessary. Click **Save changes** and reload each governed student page. A future term does not automatically move existing students into it.
3. For denial use 10 October 2026 at 23:59, which lies after term/teaching start and before today. Record the chosen dates and preserve valid ordering. Save, reload Swaps/Preferences, and show blocked behavior.
4. Restore the recorded original dates after that demonstration. If continuing positive demos, reapply the recorded future override explicitly. These overrides are test setup, not production behavior.

### T: disposable academic term

As administrator use **Terms → Create academic term**. Use a previously unused academic-year/season pair. Suggested first pass: Name “Evaluation Winter”; Academic year 2027/2028; Season Winter; Term start 2027-09-19 00:00; Term end 2028-02-01 00:00; Teaching start 2027-09-26 00:00; Teaching end 2028-01-15 00:00; Advising deadline 2027-10-15 23:59; Swap deadline 2027-10-10 23:59. All six inputs are Cairo times. Click **Create term**. Keep the students' existing current term unchanged.

### C: disposable course

As administrator use **Courses → Create Course**. Enter Code EVAL 900, Name “Evaluation Course”, Credit Hours 3, Course Type core, Faculty MET, Eligible Major CS, Offering Season winter, Recommended Semester 5, Prerequisite MATH 401. Set Weekly Session Requirements to Lectures 1, Tutorials 1, Labs 1. Click **Save Course to Catalogue**. Use this unreferenced record for course update/delete/import; create its offering only for offering scenarios. Use an unused code if the previous pass left EVAL 900 behind.

### O: disposable unassigned offering

1. Create C, then as administrator open **Offerings**. In **Create course offering**, select Winter 2026 and EVAL 900. Enter instructor “Dr. Evaluation Demo”; check eligible CS semester 5; leave **Publish this offering** unchecked.
2. The form begins with a Lecture row. Use **Add tutorial group** and **Add lab group** to complete one of each component. Set Group number 3 on every row; creation assigns session numbers automatically. Use Saturday 16:00–17:00, 17:00–18:00 and 18:00–19:00 respectively; Room “Evaluation Room A”; Maximum capacity 30. These rows do not overlap each other. If an existing disposable record conflicts, choose unused times/room/instructor and document them.
3. Click **Create offering**, select EVAL 900 in the list, and show Draft with assigned count zero. Publish only after every required slot is valid. For deletion/last-required-slot guards keep it unassigned and do not select it in a saved template. Remove the offering before deleting its course.

### G: template creation and raw-field editing

The fresh normal-student CS semester 5 templates use **MATH 501, DMET 501, CSEN 501, CSEN 503, CSEN 605 and CSEN 502**. For creation use template group 3 and select offering Group 2 for every required component of all six courses; these reproduce the seeded valid Group 2 assignments. Selecting a component group includes its multiple meetings, including CSEN 502's two lectures. A group-3 template may reuse available valid slot groups; the template group label does not create new offering slots.

The existing-template editor uses **Course code**, **Offering revision** and **Slot IDs, comma separated**, rather than a slot dropdown. Obtain IDs/revision from the selected offering's Network response as administrator; retain them locally. For a controlled Group 2 edit, replace the slot IDs for **all six courses** with each course's Group 1 component slots, including both CSEN 502 lectures. This copies the seeded valid Group 1 meetings into the unreferenced Group 2 template; save once after all six rows are changed. Confirm successful validation before presenting the update. Never guess IDs or reuse a stale revision. Run editing/assignment in a separate pass from the fresh Group 1 swap demo.

### P: student preference recipe for both staff viewers

1. As advising-student-2 click **Preferences**. Use **Add preference** for each row: Day / Prefer / Sunday; Day / Avoid / Thursday; Time range / Prefer / Monday / 10:00–12:00; Time range / Avoid / Tuesday / 08:00–09:00; Preferred group / select an eligible published group from the dropdown; Desired day off / Friday.
2. Add note “Evaluation: prefer later classes and Friday off.” Use **Move up** and **Move down** to rank rows. Click **Submit preferences** on the first save, **Update preferences** later. Avoid duplicate rows; group choices depend on Mariam's CS/semester eligibility.
3. Reload to show persistence. As advisor/coordinator select Mariam via the roster and **View weekly timetable**, then show **Scheduling preferences**. A staff read is available even after the deadline; student edits require an open advising window. This does not demonstrate full draft creation/editing.

### CSV files for Req128

Download the UI's template once to demonstrate the format. Prepared fictional files use its nine headers and UTF-8 encoding:

- [evaluation-valid.csv](#evaluation-validcsv): creates EVAL 901 and updates previously created EVAL 900. Reusing it changes the create/update counts, so use fresh course state for the stated one-create/one-update result.
- [evaluation-invalid.csv](#evaluation-invalidcsv): invalid credits and a missing prerequisite; EVAL 903 is valid but must not be imported while another row fails.
- [evaluation-corrected.csv](#evaluation-correctedcsv): corrected EVAL 902/903 rows, Unicode name and existing MATH 401 prerequisite.
- [evaluation-cycle.csv](#evaluation-cyclecsv): two new courses with mutually cyclic prerequisites; preview must reject the cycle.

Do not use workbook courses as disposable update targets. Remove only the evaluation records you created, in dependency order, or use a new isolated database for a fresh pass.

Copy each CSV block below into a UTF-8 file with the indicated name in a local temporary folder outside this repository. Select that file in the import UI; no separate fixture files are required in the checkout.

#### evaluation-valid.csv

```csv
code,name,creditHours,courseType,faculty,majors,recommendedSemesters,offeringSeasons,prerequisites
EVAL 900,Evaluation Course Imported,3,core,MET,CS,5,winter,MATH 401
EVAL 901,Evaluation Import New,3,elective,MET,CS,5,winter,MATH 401
```

#### evaluation-invalid.csv

```csv
code,name,creditHours,courseType,faculty,majors,recommendedSemesters,offeringSeasons,prerequisites
EVAL 902,Evaluation Invalid,-1,core,MET,CS,5,winter,NOPE 999
EVAL 903,Evaluation Valid Row,3,elective,MET,CS,5,winter,MATH 401
```

#### evaluation-corrected.csv

```csv
code,name,creditHours,courseType,faculty,majors,recommendedSemesters,offeringSeasons,prerequisites
EVAL 902,Evaluation تقييم,3,core,MET,CS,5,winter,MATH 401
EVAL 903,Evaluation Valid Row,3,elective,MET,CS,5,winter,MATH 401
```

#### evaluation-cycle.csv

```csv
code,name,creditHours,courseType,faculty,majors,recommendedSemesters,offeringSeasons,prerequisites
EVAL 904,Evaluation Cycle A,3,core,MET,CS,5,winter,EVAL 905
EVAL 905,Evaluation Cycle B,3,core,MET,CS,5,winter,EVAL 904
```

## API and automated evidence for cases without UI controls

UI hiding proves the visible role experience. Backend denial, exact clock boundaries, concurrency and rollback need separate evidence. The source checklist links the existing suites; do not manufacture buttons for these checks.

For an account ID, open an allowed roster/drawer and copy the returned id from its **Network** JSON response, or follow **View weekly timetable** and copy the student query value. For a notification/course/offering/slot ID use its actual response. Keep cookies and tokens out of screenshots.

For a simple read check, sign in as the case's actor, open browser Developer Tools → Console on the client, and run the following with the specified local API path:

```javascript
const response = await fetch("/api/accounts/students/<returned-account-id>");
console.log(response.status, await response.json());
```

For the explicitly specified JSON mutation checks in this isolated database:

```javascript
const response = await fetch("/api/accounts/users/<returned-account-id>/status", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ active: false }),
});
console.log(response.status, await response.json());
```

Change the path/method/body only as specified by the case and [generated API contract](apps/api/openapi.json). To attempt another recipient's notification read use PATCH on /api/notifications/<returned-notification-id>/read with no JSON body. Same-origin browser mutations supply Origin/session automatically. Reuse response variable names in a fresh Console block or rename them. Inspect HTTP status and payload; a hidden button is not a denied request. For PDF denial inspect the HTTP response without trying to parse a successful PDF as JSON.

For automated-only subcases follow the [existing suite map](docs/test-scenarios.md#verified-run-2026-10-11). From the repository root, use an existing exact test path, for example:

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm --filter @chronos/api exec vitest run src/domains/requests/req35-swap-request.test.ts
pnpm --filter @chronos/api exec vitest run src/domains/transcripts/pdf.test.ts
pnpm --filter @chronos/api exec vitest run src/infrastructure/demo-scenarios.integration.test.ts
# For the complete test/build/type/format verification:
pnpm check
Remove-Item Env:MONGODB_TEST_URI
```

Use the replica-set port actually configured locally. Without MONGODB_TEST_URI integration suites may skip. Report command/date/environment/results/skips; a component assertion is separate from a visually inspected PDF or live browser pass.

## Walkthroughs by requirement

Each case starts with the named actor on the indicated screen. Where a case switches actors, use the email matrix and separate browser profiles. Use fresh fixtures unless a recipe or prerequisite case is named. The expected statements are carried from the acceptance checklist; preserve that checklist's historical statuses until the case is actually rerun.

### Req 1 — Sign in

**Log in:** all 18 accounts in the login matrix. **Go to:** /login using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-001-01

1. Sign in with the first email and local seed password; click **Sign In**.
2. Show the name and role on Home, then use header **Sign out**.
3. Repeat for all 18 matrix rows at a human pace; record each identity separately.

**Show / expected:** Every active account reaches its home with the correct role.

#### REQ-001-02

1. At /login enter the normal-student email with a deliberately wrong password and click **Sign In**.
2. Try demo@example.com with the seed password; show the rejection and check that no public signup control exists.
3. Restore the real demo email/password and sign in successfully.

**Show / expected:** Invalid credentials are rejected, no session is created, and public signup is unavailable.

#### REQ-001-03

1. As administrator click **Students**, search 64-10011 and click Dina Hossam's result; click **Deactivate**.
2. In the student's separate browser profile try signing in with advising-student-10 and the seed password.
3. Back in the administrator drawer click **Activate**, then retry the student login and show success.

**Show / expected:** While inactive login is rejected; after reactivation login succeeds. Account records remain present.

### Req 2 — Reset password by email OTP

**Log in:** coordinator. **Go to:** /reset-password using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-002-01

1. From /login click **Forgot password?**; enter the coordinator email and click **Send reset code**.
2. Open Mailpit at http://localhost:8025; open the newest message addressed to that email and read its code.
3. Enter the code, a new local password and confirmation; click **Save New Password**, then sign in with that new password. Track it locally for subsequent coordinator demos.

**Show / expected:** Mail contains the OTP; the new password authenticates the Coordinator.

#### REQ-002-02

1. Complete REQ-002-01 and retain its consumed code locally.
2. Request another reset for the same account to reopen the code-entry form; enter the old consumed code and another proposed password.
3. Click **Save New Password** and show rejection; verify the password saved in REQ-002-01 still works. Token reuse is also covered by the auth suite.

**Show / expected:** The code is rejected and does not change the password.

#### REQ-002-03

1. Request a coordinator reset code; enter an incorrect code and matching new-password fields.
2. Click **Save New Password** and show the error; verify the current password still signs in.
3. For expiration use the controlled-clock auth suite; do not claim an expired-code pass from only the incorrect-code demo.

**Show / expected:** Reset is rejected and no password change occurs.

#### REQ-002-04

1. Keep coordinator signed in on /profile in browser profile A; in profile B complete a password reset for that same coordinator.
2. Reload /profile in A; it must require login. In B sign out and try the old password, then the new password.
3. Record both revoked-session and old-password rejection separately.

**Show / expected:** Old credentials and pre-reset sessions cannot retain access; the new password works.

### Req 3 — Log out

**Log in:** normal-student, then advisor; repeat for the other roles. **Go to:** / using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-003-01

1. Sign in as normal-student and click header **Sign out**.
2. Enter /profile, then /timetable in the address bar; both must require sign-in.
3. Repeat with advisor, then the remaining roles to demonstrate role-independent logout.

**Show / expected:** Session is cleared; protected pages return to login and do not show prior account data.

#### REQ-003-02

1. While signed in visit /profile and /timetable, then click **Sign out**.
2. Use browser Back to the protected page and refresh it.
3. Show the login page and absence of previous account details.

**Show / expected:** Authenticated content remains unavailable until a new sign-in.

### Req 4 — View own profile

**Log in:** one account from each role. **Go to:** /profile using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-004-01

1. Open Home and click the profile card's **View full profile** control, or enter /profile.
2. Read the signed-in name/email/role; as primary advising-student show ID 64-10002, major DMET, faculty MET, semester 5, standing, schedule status and assigned advisor.
3. Repeat with normal-student and each staff role; staff profiles must not invent student fields.

**Show / expected:** Each profile shows the signed-in user's full name, GUC email, role and applicable fields only.

#### REQ-004-02

1. While signed in as allowed staff, open 64-10003 in Students and obtain its returned account ID using the ID procedure below.
2. Sign in as normal-student; use the API procedure to GET /api/accounts/students/<account-id>.
3. Show denial with no peer profile data; the own Profile screen remains accessible.

**Show / expected:** Access is denied; no other student's profile data is returned.

### Req 5 — Read in-app notifications

**Log in:** advising-student, then advising-student-2. **Go to:** /notifications using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-005-01

1. Click the header bell; select **All** and mark the primary advising student's unread welcome notice with **Mark as read**.
2. Choose **Unread** and show the empty state; reload and return to **All**.
3. Show the retained read notice, updated bell count and Home notification preview.

**Show / expected:** Read state persists; unread filter and count update, and the notice remains in the recipient's all view.

#### REQ-005-02

1. Start fresh as advising-student-2; open the bell and show 13 unread and the first 20 notices.
2. Click **Load older notifications** to append the remaining five; mark one unread notice read and show 12 unread.
3. Capture that notification's returned ID in Network; as another account attempt PATCH /api/notifications/<id>/read using the API procedure. Show 404; inspect Network pages for distinct IDs.

**Show / expected:** Pages contain 20 then 5 items with no duplicate IDs; initial unread count is 13 and falls to 12; another user's notice is not exposed (404).

#### REQ-005-03

1. Mark one notice read and record its state; stop the app, rerun pnpm demo:init against the same scenario database and restart.
2. Sign in as the same recipient; open the bell and show that it remains read.
3. Run the notifications repository integration suite for first-read timestamp retention and repeated/concurrent reads; UI evidence alone covers preservation only.

**Show / expected:** Rerun preserves read state; repeated/concurrent writes retain the first read time.

### Req 6 — View student workflow roster

**Log in:** coordinator, administrator, then advisor. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-006-01

1. Click **Students** as coordinator; clear search/filters and show Omar plus the ten advising students.
2. Read identity, type, major, semester, advisor, workflow, blocking step and last update across rows/drawers.
3. Repeat as administrator with the same unfiltered roster.

**Show / expected:** Both roles can view the student list with full name, email, student ID/type, major, semester, advisor where applicable, workflow status, blocking step and update time.

#### REQ-006-02

1. As advisor click **Students**; clear filters/search and inspect the list.
2. Search 64-10001; show that the normal student is absent.
3. Clear search and open an advising student assigned to another advisor; advising access remains available.

**Show / expected:** Advisor sees only advising students, including students assigned to other Advisors; Normal Student is excluded.

### Req 7 — Search students

**Log in:** coordinator, administrator, then advisor. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-007-01

1. As coordinator click **Students** and enter 64-10002 in Search; show Mohamed Salah.
2. Replace the query with Mohamed Salah, then chronos.advising-student@student.guc.edu.eg; wait for each result to load.
3. Repeat the three searches as administrator.

**Show / expected:** Each query returns the expected student.

#### REQ-007-02

1. As coordinator and administrator search 64-10001, then 64-10002; both student types must be searchable.
2. As advisor repeat both queries in **Students**.
3. Show only advising results; clear the search before the next case.

**Show / expected:** Coordinator and Administrator search both student types; Advisor searches remain limited to advising students.

### Req 8 — Filter students

**Log in:** coordinator, administrator, then advisor. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-008-01

1. Click **Students** and clear all filters; select **Student Type**, then reset it.
2. Repeat separately for Assigned Advisor, Major, Current Semester, Academic Standing, Workflow Status and Blocking Step, using values actually shown.
3. Compare every returned row with the selected value; use **Clear all filters** between filters and show the restored roster.

**Show / expected:** Each filter returns only matching students; clearing it restores the unfiltered results.

#### REQ-008-02

1. As administrator open Dina 64-10011 and click **Deactivate**.
2. Filter Account Status to Inactive, then Active; show Dina only in the inactive result. Repeat those filters as coordinator.
3. Return as administrator to the inactive result, open Dina and click **Activate**; repeat filters and show the restored active state.

**Show / expected:** Inactive/active results match the selected state for both authorized viewer roles.

#### REQ-008-03

1. As advisor open **Students** and exercise the available major/semester/status/advisor filters.
2. Search 64-10001 and combine filters; Omar must remain absent.
3. Use the API permission/filter tests for forged student-type values; UI filter availability does not prove server enforcement.

**Show / expected:** Advisor results remain restricted to advising students; filters cannot expose Normal Student.

### Req 9 — Open student details from results

**Log in:** coordinator, administrator, then advisor. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-009-01

1. As coordinator open **Students**, search 64-10002 and click its row.
2. Show the selected record drawer with matching name, email, ID and academic details.
3. Close it, clear search, filter Advising Student and select the same row; repeat both entry paths as administrator.

**Show / expected:** Selected result opens details for the same student, with matching identity and profile information.

#### REQ-009-02

1. As advisor open **Students** and search 64-10001; show no normal-student result.
2. Clear and search 64-10003; select Mariam, assigned to advisor-2 in fresh fixtures.
3. Show her permitted advising details; use the peer-read API procedure with Omar's account ID to prove normal-student denial.

**Show / expected:** Normal-student details remain forbidden; an advisor may open only permitted advising-student details, including students assigned to other Advisors.

### Req 10 — Activate or deactivate accounts

**Log in:** administrator; use advising-student-10 in a separate browser profile. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-010-01

1. As administrator open **Students**, search 64-10011 and click Dina.
2. Click **Deactivate** and show inactive status; attempt Dina's login in a separate browser profile.
3. Click **Activate** in the administrator drawer and show Dina can sign in again.

**Show / expected:** UI status changes persist; inactive login is rejected and active login succeeds again.

#### REQ-010-02

1. Before deactivation show Dina's timetable and transcript in the student's profile; keep that session open.
2. Deactivate Dina as administrator; reload the student's protected page and show loss of access.
3. Reactivate and sign in again; compare the same timetable/transcript. Run account-status tests for stored academic/audit-history and session invariants.

**Show / expected:** Existing records remain intact. An already authenticated inactive account loses access; no unavailable activity-history page is required for this check.

#### REQ-010-03

1. As coordinator open Dina's **Students** drawer; show the absence of the administrator status control.
2. Use the API procedure to attempt PATCH /api/accounts/users/<Dina-account-id>/status with {"active":false}; show denial.
3. For a non-student administrator API status change, use the account-status suite on an isolated fixture; the current UI manages student accounts only.

**Show / expected:** Coordinator mutation is rejected. Record API result separately from the student-only UI behavior.

### Req 11 — Add an advisor

**Log in:** coordinator; administrator for denial. **Go to:** /accounts/advisors using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-011-01

1. As coordinator click **Advisors**; find Dr. Tamer Ibrahim / advisor-5 in Active advisors and click **Remove**; confirm if prompted.
2. In **Add an advisor** enter chronos.advisor-5@guc.edu.eg and click **Look up account**; show Dr. Tamer Ibrahim.
3. Click **Add advisor**, reload and show him back in Active advisors.

**Show / expected:** Valid GUC email resolves to Dr. Tamer Ibrahim and membership is added.

#### REQ-011-02

1. In **Advisors** look up demo@example.com, then the normal-student demo email; show validation/not-an-advisor failure.
2. As administrator enter /accounts/advisors; show that coordinator controls are unavailable.
3. Use the advisor membership route tests to establish server-side denial of administrator writes.

**Show / expected:** Invalid lookup is rejected; Administrator cannot perform Coordinator-only membership changes.

### Req 12 — Remove an advisor

**Log in:** coordinator; administrator for denial. **Go to:** /accounts/advisors using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-012-01

1. Before removal record advisor-5's profile/assigned student references and available schedule data.
2. As coordinator click **Advisors**, locate chronos.advisor-5@guc.edu.eg and click **Remove**; confirm and reload.
3. Show membership removal; use advisor lifecycle integration for preserved stored history. Add the advisor back before reassignment demos.

**Show / expected:** Advisor is removed from advising membership; the account and prior stored records remain.

#### REQ-012-02

1. Remove advisor-5 once; show that its Remove row is gone and other advisors remain.
2. Use the membership API/tests for repeated non-member removal and invalid-email input; there is no free-text Remove form.
3. As administrator visit /accounts/advisors and show unavailable controls; verify unauthorized removal in route tests. Restore advisor-5.

**Show / expected:** No unrelated membership is changed; unauthorized role is rejected.

### Req 13 — Email advisor membership changes

**Log in:** coordinator; Mailpit for advisor-5 messages. **Go to:** /accounts/advisors using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-013-01

1. As coordinator remove advisor-5 as setup; note that setup message separately in Mailpit.
2. Look up chronos.advisor-5@guc.edu.eg and click **Add advisor**.
3. Open the newest Mailpit message to advisor-5 and show that subject/body describe addition; membership success alone is insufficient.

**Show / expected:** A captured addition email is present for the advisor and describes the membership change.

#### REQ-013-02

1. As coordinator remove advisor-5 again.
2. In Mailpit open the new, separate message to chronos.advisor-5@guc.edu.eg and show the removal subject/body.
3. Add advisor-5 back; distinguish the restoration email from the removal evidence.

**Show / expected:** A captured removal email is present and describes the membership change.

### Req 14 — Assign or reassign advisor

**Log in:** coordinator; administrator for denial. **Go to:** /roster using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-014-01

1. As coordinator open **Students**, search 64-10003 and select Mariam; record current advisor, timetable and transcript.
2. In **Assign or reassign advisor** choose Dr. Nadia Hassan and click **Assign advisor**; then choose Dr. Amr Farouk and assign again.
3. Reopen the drawer and compare timetable/transcript; use req14/lifecycle tests for stored requests, plans and advisor-history preservation unavailable as full UI workflows.

**Show / expected:** New assignment is shown; schedule, requests, plans and previous advisor history remain.

#### REQ-014-02

1. As administrator open Mariam's drawer and show absence of Assign advisor; verify a forged assignment using the permission tests.
2. As coordinator remove advisor-5 through **Advisors**, then reopen Mariam's assignment selector; the removed advisor must be absent.
3. Use assignment tests for forged non-member/inactive IDs and unchanged stored assignment; restore advisor-5.

**Show / expected:** Unauthorized or invalid assignment is rejected without changing the current assignment or student records.

### Req 15 — View assigned advisor

**Log in:** advising-student-2; coordinator for reassignment. **Go to:** /profile using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-015-01

1. Sign in as advising-student-2 and inspect the Home profile card.
2. Open **View full profile** or /profile.
3. Show assigned Dr. Amr Farouk and chronos.advisor-2@guc.edu.eg in fresh fixtures.

**Show / expected:** Assigned advisor's name and GUC email match the current assignment.

#### REQ-015-02

1. Keep Mariam's student profile open in browser profile B.
2. As coordinator in A open 64-10003 in **Students**, choose Dr. Nadia Hassan and click **Assign advisor**.
3. Refresh B and show the updated advisor name/email; restore Dr. Amr Farouk afterward.

**Show / expected:** The updated advisor name and email appear.

### Req 16 — Create academic term and dates

**Log in:** administrator; coordinator/student for denial. **Go to:** /terms using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-016-01

1. As administrator click **Terms** and scroll to **Create academic term**.
2. Enter the disposable term values from setup T below and click **Create term**.
3. Show its saved card and all six Cairo dates; reload to confirm persistence.

**Show / expected:** Term is saved and all entered dates appear on the term record.

#### REQ-016-02

1. After setup T attempt another term with academic year 2027/2028 and Winter; show duplicate rejection.
2. Change to an unused year/season but set Term end before Term start; click **Create term**.
3. Show validation and confirm no second term was created.

**Show / expected:** Invalid submissions are rejected and do not create a partial term.

#### REQ-016-03

1. As coordinator, then normal-student, enter /terms and show absence of administrator creation controls.
2. Run term route permission tests for attempted POST /api/terms.
3. Record UI redirect and API rejection separately.

**Show / expected:** Only Administrator can create the term; unauthorized submissions are rejected.

### Req 17 — Update academic term and dates

**Log in:** administrator; normal-student/advising-student-2 for deadline checks. **Go to:** /terms using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-017-01

1. As administrator click **Terms**, select **Edit** on the disposable term T.
2. Set Name to Evaluation Winter Updated; Term start 2027-09-20 00:00; Term end 2028-02-02 00:00; Teaching start 2027-09-27 00:00; Teaching end 2028-01-16 00:00; Advising deadline 2027-10-17 23:59; Swap deadline 2027-10-12 23:59. Keep academic year 2027/2028 and Winter unchanged.
3. Click **Save changes**, reload and reopen Edit; show all six changed Cairo date values.

**Show / expected:** Each changed date persists and displays correctly.

#### REQ-017-02

1. Edit disposable term T and set teaching end before teaching start; attempt **Save changes**.
2. Try another existing academic-year/season pair, such as 2026/2027 Winter.
3. Show rejection, reload and compare the original persisted fields; no partial change is acceptable.

**Show / expected:** Edit is rejected without partially changing the saved dates.

#### REQ-017-03

1. Apply deadline setup D below to the existing **Winter 2026**, recording original values first.
2. Set swap/advising deadlines to a valid time already past; as normal-student show blocked swap and as advising-student-2 show blocked preference save.
3. As administrator restore the original values, or the explicitly recorded future demo override when continuing positive demos; use clock tests for exact boundaries.

**Show / expected:** The action is blocked after the updated deadline.

### Req 18 — Create a course

**Log in:** administrator. **Go to:** /courses using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-018-01

1. As administrator click **Courses**, then **Create Course**.
2. Fill disposable course C below, including MATH 401 prerequisite and weekly sessions.
3. Click **Save Course to Catalogue**; search EVAL 900 and click **View course details** to show all saved attributes.

**Show / expected:** Course is created with entered catalogue attributes and prerequisite.

#### REQ-018-02

1. Click **Create Course** and try the already existing code EVAL 900 or MATH 501.
2. Separately try missing Name or invalid credits, keeping all other required fields valid.
3. Show validation/server error and search the code to demonstrate no duplicate or partial record.

**Show / expected:** Backend rejects the invalid create and no duplicate/partial course appears.

### Req 19 — View catalogue and course details

**Log in:** administrator; normal-student for API checks. **Go to:** /courses using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-019-01

1. As administrator click **Courses** and search MATH 501.
2. Click **View course details**.
3. Read code/name, credit hours, type, faculty/majors, recommended semesters, seasons and prerequisites; close details afterward.

**Show / expected:** Catalogue result and detail show code, name, credits, type, faculty/major, semester, season and prerequisites.

#### REQ-019-02

1. As normal-student use the API procedure to GET /api/courses; show authenticated catalogue read.
2. Visit /courses; show the administrator page is unavailable to this role.
3. Use course route tests for student mutation denial; unavailable buttons alone do not prove backend permissions.

**Show / expected:** Authenticated catalogue API reads are permitted; the administrator page remains role-specific and student mutations are rejected.

### Req 20 — Update a course

**Log in:** administrator. **Go to:** /courses using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-020-01

1. Create disposable course C without offering/template references; search EVAL 900 and open **View course details**.
2. Click **Edit course**, change Name to Evaluation Course Updated, credits to 4 and choose a different valid prerequisite from the catalogue.
3. Click **Save Course Changes**, reload and reopen details to compare values.

**Show / expected:** Edited values persist in catalogue details.

#### REQ-020-02

1. On disposable C attempt to change its code to MATH 501; show rejection and unchanged code.
2. Open seeded MATH 501 and attempt a reference-breaking change such as its code.
3. Show error and reload original details; use course service/integration tests for reference integrity.

**Show / expected:** Invalid or reference-breaking update is rejected and the stored course remains intact.

### Req 21 — Delete a course

**Log in:** administrator. **Go to:** /courses using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-021-01

1. Create a disposable unreferenced course C; search EVAL 900.
2. Click its **Delete course** control, then confirm **Delete course** in the dialog.
3. Search again and show absence; use GET /api/courses/<returned-course-id> for missing detail if required.

**Show / expected:** Course disappears from catalogue and detail lookup.

#### REQ-021-02

1. Search seeded MATH 501 and click **Delete course**; confirm the attempted deletion.
2. Show the backend reference error; reload and show the course still exists.
3. Open Winter 2026 MATH 501 offering and normal-student timetable to show references remain intact.

**Show / expected:** Backend rejects deletion and existing references remain valid.

### Req 22 — Create an offering and slots

**Log in:** administrator; coordinator to inspect template choices. **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-022-01

1. Complete disposable course C and offering setup O below; click **Offerings**.
2. Fill **Create course offering** with Winter 2026, EVAL 900, instructor, CS semester 5 eligibility and one lecture/tutorial/lab slot.
3. Click **Create offering**; select its result and show each slot plus maximum, assigned and remaining counts.

**Show / expected:** Offering and each slot persist with group number, day, time, room and capacity; assigned and remaining counts are shown/calculated.

#### REQ-022-02

1. Create O with **Publish this offering** unchecked; show Draft.
2. Switch to coordinator, click **Templates**, **Create template**, choose Winter 2026, CS and semester 5.
3. Show EVAL 900 absent from **Published course**; cancel without saving.

**Show / expected:** Draft is not available as a schedulable published offering.

#### REQ-022-03

1. Create a second disposable course, then fill its offering with two lecture rows for the same group at overlapping times.
2. Try **Create offering**, then separately try end time before start time.
3. Show errors and verify that no partial offering was added; restore or reset disposable fixtures.

**Show / expected:** Backend rejects the conflict/invalid values without partial creation.

### Req 23 — View offerings and slot details

**Log in:** administrator. **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-023-01

1. As administrator click **Offerings** and select **Winter 2026** in the academic-term selector.
2. Click MATH 501 in the offering list.
3. Show term, instructors, eligible groups, Published badge and lecture/tutorial/lab details.

**Show / expected:** Offering detail shows term, instructors, eligible groups, publication state and all slots.

#### REQ-023-02

1. Keep MATH 501 selected and scroll through its slots.
2. For each show component/group/day/time/room, maximum capacity, assigned students and remaining seats.
3. Compare remaining with maximum minus assigned; include an assigned Group 1 slot and a Group 2 slot.

**Show / expected:** Slot shows type, group, day, start/end, room, maximum and assigned counts, and calculated remaining seats.

### Req 24 — Duplicate offerings between terms

**Log in:** administrator (workflow unavailable). **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-024-01

1. As administrator open **Offerings** and show that there is no duplicate-between-terms action.
2. Point to Req24 in the deferred-workflow checklist.
3. State Deferred; manually creating another offering cannot demonstrate duplication.

**Show / expected:** Deferred; do not attempt to treat manual recreation as duplication coverage.

### Req 25 — Update an offering or slot

**Log in:** administrator. **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-025-01

1. Create unassigned offering O; open it under **Offerings** and click **Edit**.
2. Change instructor and a slot's room to Evaluation Room B; optionally move an unassigned time validly.
3. Click **Save offering**, reload and show changes in the selected detail.

**Show / expected:** Valid changes persist and slot details reflect the new values.

#### REQ-025-02

1. On O try two same-group component sessions with overlapping times; show rejection.
2. On a seeded assigned MATH 501 Group 1 slot set Capacity below its displayed assigned count; the field's minimum may block submission in the browser.
3. Click **Save offering**, show the validation/error and reload to compare old slot data/counts. Run offering mutation integration tests to establish backend rejection and stored reference consistency independently of the input's minimum.

**Show / expected:** Backend rejects the invalid update; counts, schedule references and prior slot data remain unchanged.

### Req 26 — Delete an offering or slot

**Log in:** administrator. **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-026-01

1. Use unassigned draft O; in its read-only slot list click **Delete slot** on its lab and accept the browser confirmation. This control is outside Edit mode.
2. Show that slot removed, then click offering **Delete**; accept confirmation.
3. Show offering absent while seeded MATH 501 remains. Delete C only after removing its offering.

**Show / expected:** Selected records are removed and unrelated records remain.

#### REQ-026-02

1. Open seeded Winter 2026 MATH 501 and attempt **Delete**; accept confirmation if offered.
2. Attempt **Delete slot** for an assigned Group 1 slot from the read-only slot list, outside Edit mode.
3. Show rejection for both and unchanged assigned/remaining counts after reload; do not move real or shared students.

**Show / expected:** Backend rejects deletion; assignments and capacity accounting stay consistent.

#### REQ-026-03

1. Create unassigned O with one of each required component; **Publish** it.
2. From the read-only slot list attempt **Delete slot** for its only lecture, accept confirmation and show rejection; repeat separately for tutorial/lab from the intact record.
3. Click **Unpublish**, then **Delete slot** on one required slot, still outside Edit mode; show draft deletion success. Run publication integration for unchanged revision on rejection.

**Show / expected:** Published deletion is rejected without changing slots or revision; the draft slot can be removed.

### Req 27 — Publish and unpublish offerings

**Log in:** administrator; coordinator to inspect template choices. **Go to:** /offerings using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-027-01

1. Create valid draft O and click **Publish** in its selected detail.
2. As coordinator click **Templates**, **Create template** and select Winter 2026 / CS / semester 5.
3. Show EVAL 900 now in Published course with valid groups; cancel without creating a reference.

**Show / expected:** Offering becomes published and its valid slots become available for scheduling/template creation.

#### REQ-027-02

1. Return as administrator and **Unpublish** unused O.
2. As coordinator reopen template creation for the same term/major/semester.
3. Show EVAL 900 absent; cancel and restore/reset as required.

**Show / expected:** Offering becomes unavailable for scheduling.

#### REQ-027-03

1. As administrator select seeded Winter 2026 MATH 501 and click **Unpublish**.
2. Show rejection because released/processed schedules reference it.
3. Reload and show Published still set; check the normal-student timetable remains available.

**Show / expected:** Backend blocks the change and preserves the active schedule.

### Req 28 — Create a standard schedule template

**Log in:** coordinator. **Go to:** /schedule-templates using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-028-01

1. As coordinator click **Templates**, then **Create template**; select Winter 2026, CS, semester 5, group 3.
2. For each of the six normal-student course codes in setup G choose Published course, **Add course**, then valid lecture/tutorial/lab groups.
3. Click **Create template**, reload and select the new CS semester 5 Group 3 template; inspect assignments. The exact selection must pass validation before presenting it.

**Show / expected:** Template is saved for the selected term, major, semester and group with the selected assignments.

#### REQ-028-02

1. Open Create template; show that draft O cannot be selected.
2. Add a published course but leave a required group unchosen, or remove a required course before submission.
3. Click **Create template** and show blocked/invalid creation; run standard-template creation tests for forged unpublished IDs or slot combinations unavailable in UI.

**Show / expected:** Backend rejects invalid template creation and no partial template is saved.

### Req 29 — Update a standard schedule template

**Log in:** coordinator. **Go to:** /schedule-templates using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-029-01

1. Start fresh before group assignment; select CS semester 5 **Group 2** from Schedule template.
2. Follow setup G to replace all six courses' slot IDs with their Group 1 meetings, including both CSEN 502 lectures; retain actual offering revisions and save only after all rows are changed.
3. Click **Save template**, reload and reselect Group 2 to show persisted assignments. Do not guess IDs; template edit currently exposes raw fields.

**Show / expected:** Updated assignment persists.

#### REQ-029-02

1. Select Group 2; choose Omar in **Normal student** and click **Assign group**.
2. Try an otherwise valid template assignment edit and click **Save template**.
3. Show reference rejection and preserved student timetable; restore a fresh fixture set before swap demos.

**Show / expected:** Backend rejects edits to a referenced template and preserves the student schedule.

### Req 30 — Assign or reassign a normal student

**Log in:** coordinator; normal-student to verify the result; administrator for denial. **Go to:** /schedule-templates using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-030-01

1. Complete the valid Group 2 edit in REQ-029-01, then select that same template.
2. Choose Omar Ahmed / 64-10001 in **Normal student** and click **Assign group**.
3. In the normal-student session refresh Profile, Schedule and Timetable; show Group 2 and the processed template-derived schedule.

**Show / expected:** Student receives a processed schedule sourced from the selected published template.

#### REQ-030-02

1. On the selected Group 2 template click **Assign group** again for Omar; show successful unchanged assignment.
2. Select valid Group 1 and assign Omar to it.
3. Refresh the student's Schedule/Timetable; compare group and sessions. Run assignment integration to establish idempotency and atomic counts.

**Show / expected:** Repeated identical assignment is idempotent; valid reassignment updates the student’s group/schedule consistently.

#### REQ-030-03

1. As administrator enter /schedule-templates and show coordinator controls unavailable.
2. As coordinator show that advising students are absent from the Normal student selector.
3. Run standard-group assignment tests for forged administrator writes and advising-student targets; reset fixtures before Req35.

**Show / expected:** Backend role/type guard rejects the assignment.

### Req 31 — View a student’s weekly schedule

**Log in:** normal-student, all ten advising students, advisor, coordinator, administrator. **Go to:** /timetable using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-031-01

1. As normal-student click **Timetable**; read course labels, component times, rooms and Days off.
2. As advising-student-2 open Timetable and show its processed schedule.
3. As advisor/coordinator open that student's roster drawer and click **View weekly timetable**; show the matching authorized calendar.

**Show / expected:** Each authorized actor sees the weekly calendar, course details and days off.

#### REQ-031-02

1. Sign in separately as each advising account and click **Timetable**, using the visibility matrix below.
2. Show schedules for primary, 2, 7, 9 and 10; show unavailable/hidden states for 3, 4, 5, 6 and 8 without private assignments.
3. As advisor choose students 3 and 8 from Timetable's student selector; show permitted staff drafts/validation blockers. Record all ten student results.

**Show / expected:** Own schedules are visible for primary, 2, 7, 9 and 10; 3 (incomplete), 4 (reopened), 5 (absent), 6 (private) and 8 (stale) disclose no hidden assignments. A valid review release remains visible in pending approval (7). Staff can inspect permitted drafts/blockers.

#### REQ-031-03

1. Capture Mariam's account ID from an allowed roster and sign in as normal-student.
2. GET /api/schedules/students/<Mariam-account-id> with the API procedure; show denial. A student URL query alone may still show the caller's own schedule.
3. As administrator click Timetable and select Mariam; show read-only schedule with no advising editing controls.

**Show / expected:** Peer access is denied; Administrator has read-only access.

### Req 32 — View registered courses and credit hours

**Log in:** normal-student, then advising-student-2. **Go to:** /schedule using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-032-01

1. As normal-student click **Schedule**; show **My Registered Courses**, each course's credits and total registered credits.
2. Add the displayed credit values and compare the total.
3. Repeat as advising-student-2; show each student's own registered course list.

**Show / expected:** Each registered course and its catalogue credit hours are shown; total equals the sum of listed credits.

#### REQ-032-02

1. As each student GET /api/schedules/students/<peer-account-id> using a known ID.
2. Show denial and no peer registration/credit data.
3. Return to own Schedule and show the unaffected own summary.

**Show / expected:** Backend denies access to another student’s registration details.

### Req 33 — View registered course slot details

**Log in:** normal-student, then advising-student-2. **Go to:** /schedule using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-033-01

1. As normal-student click **Schedule**, then click a row under **My Registered Courses**.
2. Show the **Assigned Group Slots** inspector with every assigned lecture/tutorial/lab group, day, time and location.
3. Repeat as advising-student-2. Timetable shows the calendar; Schedule supplies this selectable inspector.

**Show / expected:** Selected course shows its assigned lecture, tutorial and lab groups with weekly time/location details.

#### REQ-033-02

1. As normal-student open **Schedule** and select **CSEN 502**.
2. Show both assigned lecture meetings, plus other assigned components.
3. For a course without an optional component use a controlled schedule fixture/component test; fresh seeds do not supply that absence case. Do not fabricate a missing-component pass.

**Show / expected:** All assigned meetings appear, including both CSEN 502 lectures; no unassigned component is fabricated.

### Req 34 — View eligible whole-schedule swap destinations

**Log in:** normal-student; coordinator/administrator for staff read; advising-student for denial. **Go to:** /requests using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-034-01

1. Start fresh with Omar in Group 1; click **Swaps**.
2. Show Current Group and its course set; inspect Group 2 under **Eligible Destination Groups** and its complete weekly preview.
3. Compare exact course-code sets with no extra/missing course; destination preview remains readable even when submission deadline is closed.

**Show / expected:** Each destination has the same course-code set, with no extra or missing subjects, and displays its group number and complete weekly lecture/tutorial/lab schedule.

#### REQ-034-02

1. Run destination-service tests with extra/missing-course and other-term template fixtures.
2. Show the fresh UI destination list for context.
3. Record the automated eligibility outcome separately; creating such templates safely may itself be rejected by academic validation, so this is not a guaranteed UI-only setup.

**Show / expected:** Ineligible group is absent from the destination list.

#### REQ-034-03

1. As advising-student enter /requests; show the advising-student notice without swap selection.
2. GET /api/requests/swap-destinations to establish role denial.
3. As coordinator/administrator click Swaps, choose Omar in **Select Normal Student to Inspect Swap Destinations**, and show his destination previews.

**Show / expected:** Advising Student is denied; staff can inspect the selected normal student while students can inspect only themselves.

### Req 35 — Submit a whole-schedule swap request

**Log in:** normal-student; administrator for deadline setup; advising-student for denial. **Go to:** /requests using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-035-01

1. Reset to fresh Group 1 and apply future swap deadline setup D to existing Winter 2026.
2. As normal-student click Swaps, select Group 2 and click **Submit swap request**.
3. Show success and fixed Current Group/current schedule; read the response in Network. Submission alone does not complete the exchange or change the student's group.

**Show / expected:** Request is created; current group and processed schedule are populated by the backend and cannot be edited by the student.

#### REQ-035-02

1. After REQ-035-01 reload Swaps and attempt another Group 2 submission; show existing-active-request rejection.
2. Show current/ineligible groups cannot be selected as legitimate destinations; use req35 tests for forged destinations on fresh state.
3. Reset between invalid-destination subcases, so an existing active request cannot mask their validation.

**Show / expected:** A second active request and invalid destinations are rejected without partial changes.

#### REQ-035-03

1. As administrator restore the original expired swap deadline; as normal-student reload Swaps and show closed submission.
2. As advising-student show the non-swapping notice; use route tests for forbidden POST.
3. Run req35-swap-request tests for the exact inclusive deadline boundary; no UI click proves exact clock behavior.

**Show / expected:** Expired submission and unauthorized role are rejected; deadline boundary follows the documented rule.

### Req 49 — Download or print a processed schedule

**Log in:** normal-student, advising-student-2; primary advising-student and advising-student-5 for unavailable exports. **Go to:** /timetable using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-049-01

1. As normal-student click Timetable, then **Download CSV**; open the downloaded file and compare all sessions.
2. Click **Print / Save PDF**, then use the print page's print control/browser dialog; save a local PDF and compare name, term, groups, times and locations.
3. Repeat as advising-student-2. This schedule download is CSV; PDF comes through print.

**Show / expected:** Output matches the student's processed courses, components, times and locations.

#### REQ-049-02

1. As primary advising-student open Timetable and show no processed export; repeat as student 5 with no schedule.
2. Visit /timetable/print and show unavailable processed output.
3. Use processed-export permission tests for attempted peer export, since the UI only exports the caller's own schedule.

**Show / expected:** Unprocessed/absent schedules cannot be presented as processed exports; student access stays limited to their own schedule.

### Req 50 — List advising students

**Log in:** advisor; coordinator/student for API denial. **Go to:** /advising using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-050-01

1. As advisor click **Advisees**, clear search and filters.
2. Show all ten advising students with assigned advisor, status, blocking step and update time, including other advisors' students.
3. Search Omar 64-10001 and show absence; clear search.

**Show / expected:** All advising students appear, with assigned Advisor, calculated workflow status, blocking step and last update; Normal Student is excluded.

#### REQ-050-02

1. As advising-student GET /api/advising/students using the API procedure.
2. Repeat as coordinator and show advisor-only endpoint denial.
3. As coordinator click Students instead and show its authorized roster workflow.

**Show / expected:** Advisor-only list endpoint rejects unauthorized roles. Coordinator uses its separate roster workflow.

### Req 51 — Search advising students

**Log in:** advisor. **Go to:** /advising using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-051-01

1. As advisor click Advisees and search 64-10002, Mohamed Salah and the primary advising email separately.
2. Clear search between queries and wait for the debounce/loading state to settle.
3. Search 64-10003, assigned to Dr. Amr Farouk; show that the roster includes other advisors' students.

**Show / expected:** Each search returns the matching advising student across the full advising roster.

#### REQ-051-02

1. Search evaluation-no-match and show the empty result.
2. Replace with 64-10001 and show no normal student.
3. Click **Clear** and show all ten advising students again.

**Show / expected:** No unrelated/normal student appears; the empty state is usable and clearing restores the roster.

### Req 52 — Filter advising students

**Log in:** advisor. **Go to:** /advising using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-052-01

1. As advisor open Advisees; apply Advisor, Major, Advising Reason and Schedule Status separately.
2. Clear filters between each, then combine Major CS with a search for 64-10003 and a compatible advisor/status.
3. Show every result satisfies all selected filters; use **Clear filters** and clear search to restore all rows.

**Show / expected:** Results satisfy every chosen filter; own and other Advisors can be selected; clearing restores the list.

#### REQ-052-02

1. On Advisees clear all other filters.
2. Choose **Pending Request Type** = mandatory-course-removal.
3. Show only Mohamed 64-10002 and Mariam 64-10003; Youssef 64-10004's approved request does not count as pending.

**Show / expected:** Only `64-10002` and `64-10003` appear. Student 3's approved request does not qualify as pending.

#### REQ-052-03

1. Choose Major CS and search 64-10002 (DMET) to produce no matches.
2. Show the empty result with no stale row; clear filters/search.
3. Use req52 route/integration tests for an invalid filter value; select controls only offer valid values.

**Show / expected:** UI shows an empty result without stale rows; invalid API filters are rejected.

### Req 53 — Open advising student details

**Log in:** advisor; advising-student for denial. **Go to:** /advising using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-053-01

1. As advisor search 64-10003 in Advisees and select Mariam's result.
2. Show matching ID/name and academic/advising details in the drawer despite assignment to advisor-2.
3. Close, filter Major CS and select the same result again; verify identity does not come from a previous selection.

**Show / expected:** The drawer opens the selected student's permitted academic/advising details, matching the result identity.

#### REQ-053-02

1. Capture Omar's account ID as coordinator/administrator before this check.
2. As advisor GET /api/advising/students/<Omar-account-id>, then a syntactically valid nonexistent ID; show no inappropriate detail.
3. As advising-student request Mariam's staff detail endpoint; show role denial using the API procedure.

**Show / expected:** Non-advising/missing targets are not exposed; unauthorized actors cannot open staff details.

### Req 54 — View academic history

**Log in:** advising-student; advisor and coordinator for staff read. **Go to:** /academic-history using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-054-01

1. As primary advising-student click **History**.
2. Show completed CSEN 601/B and MATH 501/C, current courses and remaining courses with credits/prerequisites/seasons plus advisor, major, GPA, completed hours and semester.
3. As advisor/coordinator open Mohamed's drawer and click **View academic history**; compare the same student.

**Show / expected:** Completed courses with grades, current courses and remaining courses are separated. Advisor, major, GPA, completed hours and semester are shown; remaining courses include credit hours, prerequisites and offering season. Completed fixtures include CSEN 601/B and MATH 501/C.

#### REQ-054-02

1. As advising-student-6 (private draft) open History and show no unreleased draft courses in student-facing current courses.
2. Obtain a peer account ID from staff, then as advising-student GET /api/advising/academic-history/<peer-account-id>.
3. Show denial; staff may see permitted academic information through the roster link.

**Show / expected:** Unreleased draft assignments do not leak into student-facing current courses; peer access is rejected.

### Req 55 — Select an attended academic year and view transcript

**Log in:** advising-student and the specified numbered students; advisor/coordinator for staff read. **Go to:** /transcript using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-055-01

1. As primary advising-student click **Transcript** and select 2024/2025 in Academic year; show explicit empty transcript.
2. Select 2025/2026 and show attended Winter/Spring records, then switch back to verify no stale rows.
3. As advisor/coordinator select Mariam through **View transcript** or the transcript Student selector and repeat both years.

**Show / expected:** Attended years are selectable; 2024/2025 is explicitly empty; 2025/2026 shows the selected student's Winter/Spring records. Changing year does not retain stale results.

#### REQ-055-02

1. As primary advising-student select 2025/2026 and expand/read Winter 2025 MATH 501's original and makeup entries.
2. As advising-student-7 inspect its two makeup outcomes in their original term.
3. Repeat 2025/2026 as students 2, 5 and 6 and show separate Summer 2026 retakes; read recorded grades without inventing final-grade calculations.

**Show / expected:** Dated first/second makeup outcomes stay under their original attended term; Summer retakes are represented separately; no invented final-grade calculation replaces recorded outcomes.

#### REQ-055-03

1. Show the Transcript year selector only offers attended years.
2. As primary advising-student GET /api/transcripts/me?academicYear=2035%2F2036, then /api/transcripts/students/<peer-account-id>?academicYear=2025%2F2026.
3. As normal-student GET /api/transcripts/me/academic-years; record explicit invalid-selection handling and permission denial.

**Show / expected:** Invalid/unattended selection is handled explicitly and access is limited to permitted actors.

### Req 56 — Download displayed transcript as PDF

**Log in:** advising-student-2; advisor/coordinator for staff read; normal-student for denial. **Go to:** /transcript using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-056-01

1. As advising-student-2 open Transcript, select 2025/2026 and click **Download Official Transcript PDF**; open it and compare with the displayed student/year.
2. Select empty 2024/2025 and download again; show an explicit empty transcript PDF.
3. As advisor/coordinator select the same student and repeat; verify identity/year before every download.

**Show / expected:** PDF matches the displayed student and year, including recorded results or an explicit empty transcript.

#### REQ-056-02

1. As primary advising-student attempt /api/transcripts/students/<peer-account-id>/pdf?academicYear=2025%2F2026 using the API procedure.
2. As normal-student attempt /api/transcripts/me/pdf?academicYear=2025%2F2026.
3. Show forbidden responses without a peer document; student own downloads remain permitted.

**Show / expected:** Unauthorized download is rejected rather than returning another student's document.

#### REQ-056-03

1. Run domains/transcripts/pdf.test.ts with its supported Unicode fixture.
2. Inspect test assertions for extracted text and render/open a fixture PDF when manually assessing glyph appearance.
3. Record automated text evidence and visual glyph evidence separately; the fresh English-name UI alone does not exercise every supported character.

**Show / expected:** Glyphs render and searchable text retains supported Unicode characters.

### Req 57 — Submit or update scheduling preferences

**Log in:** advising-student-2; administrator for deadline setup. **Go to:** /scheduling-preferences using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-057-01

1. Apply future advising deadline setup D if needed, then as advising-student-2 click **Preferences**; show initially no saved priorities.
2. Follow preference recipe P below, click **Submit preferences**, reload, then edit the note/order with **Move up**/**Move down** and **Update preferences**.
3. Show saved priority order, all supported preference variants and update time; saving preferences must not change the timetable.

**Show / expected:** Supported fields and priority order persist for the signed-in student with an update time; preferences remain optional.

#### REQ-057-02

1. Add a Time range with end before start, or add an identical preference twice; attempt save and show validation.
2. Correct/remove invalid rows and verify the previous saved version survives a failed submission.
3. Use preference route/service tests for forged peer writes, wrong roles and backend conflicts; preferences are optional and cannot override academic rules.

**Show / expected:** Backend validation and ownership/role checks reject invalid or unauthorized writes; preferences cannot override academic rules.

#### REQ-057-03

1. As administrator set Winter 2026 advising deadline to a valid past time under setup D.
2. As advising-student-2 reload Preferences, show editing blocked and attempt a stale-open save if available.
3. Restore the recorded demo deadline; run controlled-clock and concurrent-write preference suites for exact boundary and revision behavior.

**Show / expected:** After-deadline save is rejected; clock boundaries and persistence are verified automatically.

### Req 58 — View student preferences in schedule context

**Log in:** advising-student-2 to save; advisor and coordinator to view. **Go to:** /timetable using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-058-01

1. Save recipe P as advising-student-2 before the active deadline; retain its timetable for comparison.
2. As advisor open Advisees, search 64-10003, select Mariam and click **View weekly timetable**.
3. Read the current-term **Scheduling preferences** card, ordered rows, note and update time; compare unchanged weekly sessions.

**Show / expected:** The latest current-term submission appears in saved priority order with its note and update time; viewing it does not change the schedule.

#### REQ-058-02

1. Keep recipe P saved for Mariam.
2. As coordinator open Students, search 64-10003, select Mariam and click **View weekly timetable**.
3. Show the same current-term order, note and timestamp as the advisor session.

**Show / expected:** Coordinator sees the same current-term preference order, note and update time.

#### REQ-058-03

1. Keep advisor/coordinator selected on Mariam; in the student's separate browser profile reorder recipe P and change its note to Evaluation preference update.
2. Click **Update preferences**.
3. In each staff profile click **Refresh preferences** or reselect Mariam; show the new ranking/note/time and removal of the old order.

**Show / expected:** The staff view shows the latest saved order, note and timestamp; the previous preference rows are gone.

#### REQ-058-04

1. Choose a student who has not submitted preferences, such as primary advising-student after submitting only Mariam's recipe.
2. As advisor/coordinator open that student's timetable using the roster link.
3. Show the non-blocking empty preference state and still-visible released timetable; no Mariam preference may carry over.

**Show / expected:** The card shows an empty, non-blocking state and no preferences from another student; the existing weekly timetable remains visible.

#### REQ-058-05

1. As Mariam click Preferences and **Remove** on every priority; clear the note for a fully empty example.
2. Click **Update preferences** to save the empty list.
3. As advisor/coordinator refresh Mariam's preference card; show no old rows and the retained latest update time.

**Show / expected:** No old preference rows remain; the cleared state is non-blocking and retains the latest update time.

#### REQ-058-06

1. With staff viewing Mariam's timetable/preferences, stop the development server in its terminal.
2. Click **Refresh preferences** or reload, show a recoverable error; restart pnpm dev against the same scenario database.
3. Click the card's retry control and show Mariam's current preferences, checking there is no data from another selected student.

**Show / expected:** The card reports a recoverable load error and retry loads the selected student's current preferences without exposing data from the previously selected student.

### Req 61 — View mandatory-course candidates

**Log in:** advisor, then coordinator; students for denial. **Go to:** /advising using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-061-01

1. As advisor click Advisees, select Mohamed 64-10002 and scroll to **Mandatory course candidates**.
2. Show one CSEN 401 candidate despite two failed attempts.
3. Select Mariam 64-10003 and show unattended MATH 401; a pending removal request does not exclude either candidate.

**Show / expected:** Two failed CSEN 401 attempts produce one candidate for the primary student; unattended MATH 401 is a candidate for student 2. Pending removal does not exclude either course.

#### REQ-061-02

1. In Advisees select Youssef 64-10004; show the approved CSEN 401 removal leaves no corresponding candidate.
2. Select Nour 64-10005 and show the empty candidate state.
3. Do not equate this read with the deferred coordinator removal-review workflow.

**Show / expected:** Approved CSEN 401 removal excludes student 3's failed course; student 4 has no candidates.

#### REQ-061-03

1. As coordinator use Students drawers to repeat the four candidate reads from the preceding cases.
2. As normal/advising student GET /api/advising/students/<advising-account-id>/mandatory-course-candidates and show denial.
3. As staff try a missing account and Omar's normal account ID; show no candidate disclosure. Administrator has no candidate card.

**Show / expected:** Allowed staff receive the correct candidates; unauthorized roles and inappropriate targets disclose no candidate data.

### Req 89 — View wallet balance and transaction history

**Log in:** advising-student, then advising-student-2; other roles for denial. **Go to:** /wallet using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-089-01

1. As primary advising-student click **Wallet**.
2. Show EGP 450, refund credit EGP 1,200, payment debit EGP 750, Cairo dates and related request/payment labels.
3. Repeat as advising-student-2 and show the wallet belongs to Mariam. These are fixture ledger reads, not a payment-provider demonstration.

**Show / expected:** Each user's own wallet shows EGP 450, an EGP 1,200 refund credit and EGP 750 payment debit, amounts, Cairo dates and related request/payment labels.

#### REQ-089-02

1. As normal-student and each staff role GET /api/finance/wallet; show denial.
2. Use finance service/integration tests or a controlled isolated empty-wallet fixture to demonstrate EGP 0 and empty history.
3. Fresh advising fixtures all have transactions; do not expect student 5 or another role to supply an empty wallet UI.

**Show / expected:** Other roles are denied; an empty own wallet shows EGP 0 and empty history.

#### REQ-089-03

1. Record the displayed wallet balance/labels and transaction IDs from Network.
2. Stop the app, rerun pnpm demo:init against the same database, restart and revisit Wallet as the same student.
3. Show no duplicate rows; run demo acceptance's wallet-preservation test for tester-edited labels/IDs, which cannot be edited through this UI.

**Show / expected:** Existing transaction IDs and tester-edited labels survive reruns without duplicate ledger rows.

### Req 128 — Import multiple courses from CSV

**Log in:** administrator. **Go to:** /courses using the navigation table. See [the checklist](docs/test-scenarios.md#tests-by-requirement) for recorded results.

#### REQ-128-01

1. Create unreferenced EVAL 900 using C; open Courses and click **Import Courses from CSV**, then **Download CSV Template**.
2. Choose evaluation-valid.csv linked below and click **Preview import**; show one create and one update.
3. Click **Confirm import**, then search EVAL 900 and EVAL 901 and inspect their details; show no duplicate code.

**Show / expected:** New course is created and existing course is updated once; no duplicate code is created.

#### REQ-128-02

1. In Courses → Import Courses from CSV choose evaluation-invalid.csv and click **Preview import**.
2. Show row/field errors for invalid credits and missing prerequisite; Confirm import must be disabled.
3. Search EVAL 903 and show it was not partially imported; separately remove a required CSV header in a local copy and preview to show header validation.

**Show / expected:** Row-level errors identify invalid rows and block import of every row until corrected.

#### REQ-128-03

1. Choose evaluation-corrected.csv and click Preview import, then Confirm import.
2. Search EVAL 902 and EVAL 903; open details and show Unicode name, credits, type, faculty/major, semester/season and MATH 401 prerequisite.
3. Show that correcting all invalid rows permits the entire import.

**Show / expected:** Corrected rows import and preserve course attributes, including Unicode names and prerequisites.

#### REQ-128-04

1. Choose evaluation-valid.csv and obtain a valid preview in administrator profile A; in profile B edit unreferenced EVAL 900's name and save.
2. Return to A and click Confirm import; show the stale-preview conflict and preview-again message.
3. Preview evaluation-cycle.csv and show cycle rejection; use import integration/route tests for unauthorized writes and rollback. Reset disposable fixtures afterward.

**Show / expected:** Stale previews require a new preview; cycles and unauthorized writes are rejected; failed import leaves no partial changes.

## Shared resilience and presentation walkthroughs

### SHARED-01

**Log in:** the permitted account for the page being demonstrated.

1. Keep an allowed protected page open, stop the dev server, then reload/retry the page.
2. Show its connection/load error and absence of another account's data.
3. Restart pnpm dev against the same database and retry; record page/role and actual recovery result.

**Show / expected:** Recoverable error/retry behavior; prior-account data is not exposed.

### SHARED-02

**Log in:** the permitted account for the page being demonstrated.

1. Set MONGODB_TEST_URI to a disposable local replica set as shown below.
2. Run pnpm check or the exact existing integration suites listed in the acceptance checklist.
3. Show transaction/concurrency results separately from UI demonstrations; record any skipped suites explicitly.

**Show / expected:** Concurrency and rollback preserve atomic changes and unrelated records; no lost/duplicate writes.

### SHARED-03

**Log in:** the permitted account for the page being demonstrated.

1. For each demonstrated role/page use a desktop viewport and a narrow mobile viewport; scroll the bottom navigation horizontally if necessary.
2. Navigate with Tab/Shift+Tab/Enter and test focus, labels, invalid form messages and no-match/empty states.
3. Exercise loading/error/retry states with the controlled outage; record observed issues against each requirement rather than marking every page passed at once.

**Show / expected:** Controls remain accessible, layout usable and errors actionable.

## Deferred requirements: evaluation boundary

For each row below: (1) identify the workbook requirement; (2) state that its complete workflow is unavailable; (3) retain Deferred in the checklist and do not attempt a neighboring screen as evidence. No login or click path can demonstrate these features end to end yet. Req24 is covered above; Req58 demonstrates staff consultation only. Req119 assignment components and Req122 roster reads do not complete their larger workflows.

These remaining workbook requirements are outside the currently available end-to-end workflows. Each is listed individually for traceability; none is marked Passed. Create executable test cases when its routes, UI and relevant fixtures ship. Req 24 has its own deferred section above.

| Requirement                                                    | Workbook behavior                                                                                                                                                                                                                                                             | Result / scope                                                                                                            |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Req 36](.agent/requirements/requirements.md#requirement-36)   | view open whole-schedule swap requests that I am eligible to complete                                                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 37](.agent/requirements/requirements.md#requirement-37)   | complete an eligible open whole-schedule swap request and move into the requester's current group                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 38](.agent/requirements/requirements.md#requirement-38)   | view my submitted or completed whole-schedule swap requests, their group details and statuses                                                                                                                                                                                 | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 39](.agent/requirements/requirements.md#requirement-39)   | withdraw my own open whole-schedule swap request                                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 40](.agent/requirements/requirements.md#requirement-40)   | request a change to one assigned lecture, tutorial or lab slot in my completed schedule before it is processed and include an optional preference note                                                                                                                        | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 41](.agent/requirements/requirements.md#requirement-41)   | view my slot-change requests, their statuses and the Advisor or Coordinator response                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 42](.agent/requirements/requirements.md#requirement-42)   | withdraw my pending slot-change request                                                                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 43](.agent/requirements/requirements.md#requirement-43)   | view a list of advising-student slot-change requests                                                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 44](.agent/requirements/requirements.md#requirement-44)   | search advising-student slot-change requests using a student ID, student name or course code                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 45](.agent/requirements/requirements.md#requirement-45)   | filter advising-student slot-change requests by request status, Advisor, course and submission date                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 46](.agent/requirements/requirements.md#requirement-46)   | view and select an advising-student slot-change request from the displayed search or filter results to open its details                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 47](.agent/requirements/requirements.md#requirement-47)   | compare the student's current slot with available alternatives, remaining seats and timetable clashes                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 48](.agent/requirements/requirements.md#requirement-48)   | approve or reject an advising-student slot-change request and provide an optional response note                                                                                                                                                                               | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 59](.agent/requirements/requirements.md#requirement-59)   | view an advising student's advising reason, system-calculated credit-hour allowance, schedule status and bachelor-project eligibility                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 60](.agent/requirements/requirements.md#requirement-60)   | add the bachelor project to an eligible student's schedule and select whether it will be taken in Winter or Spring                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 62](.agent/requirements/requirements.md#requirement-62)   | create an open draft schedule for an advising student                                                                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 63](.agent/requirements/requirements.md#requirement-63)   | select the mandatory courses to include in an advising student's schedule                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 64](.agent/requirements/requirements.md#requirement-64)   | request the removal of a mandatory course and provide the reason                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 65](.agent/requirements/requirements.md#requirement-65)   | view a list of mandatory-course removal requests                                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 66](.agent/requirements/requirements.md#requirement-66)   | search mandatory-course removal requests using a student ID, course code or Advisor's name or GUC email                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 67](.agent/requirements/requirements.md#requirement-67)   | filter mandatory-course removal requests by Advisor, request status and submission date                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 68](.agent/requirements/requirements.md#requirement-68)   | view and select a mandatory-course removal request from the displayed search or filter results to open its details                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 69](.agent/requirements/requirements.md#requirement-69)   | approve or reject a mandatory-course removal request and provide a response note                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 70](.agent/requirements/requirements.md#requirement-70)   | view the other courses an advising student is eligible to take in the selected term                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 71](.agent/requirements/requirements.md#requirement-71)   | add an eligible non-mandatory course to an advising student's draft schedule                                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 72](.agent/requirements/requirements.md#requirement-72)   | remove a non-mandatory course from an advising student's draft schedule                                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 73](.agent/requirements/requirements.md#requirement-73)   | view the selected, allowed, extra and remaining credit hours while building an advising student's schedule                                                                                                                                                                    | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 74](.agent/requirements/requirements.md#requirement-74)   | save an advising student's incomplete schedule as a draft and continue editing it later                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 75](.agent/requirements/requirements.md#requirement-75)   | select a chosen course and view its available lecture, tutorial and lab slots with remaining capacities                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 76](.agent/requirements/requirements.md#requirement-76)   | assign a student's lecture, tutorial and lab slots for a selected course                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 77](.agent/requirements/requirements.md#requirement-77)   | change a student's assigned lecture, tutorial or lab slot                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 78](.agent/requirements/requirements.md#requirement-78)   | remove a student's assigned lecture, tutorial or lab slot                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 79](.agent/requirements/requirements.md#requirement-79)   | view all validation issues in a draft schedule before processing it                                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 80](.agent/requirements/requirements.md#requirement-80)   | mark a completed and valid advising schedule as Ready for Student Review                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 81](.agent/requirements/requirements.md#requirement-81)   | process a valid advising schedule                                                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 82](.agent/requirements/requirements.md#requirement-82)   | reopen a processed advising schedule and provide a reason                                                                                                                                                                                                                     | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 83](.agent/requirements/requirements.md#requirement-83)   | request extra credit hours for an advising student and specify the courses and requested hours                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 84](.agent/requirements/requirements.md#requirement-84)   | view all extra-hours requests and their details                                                                                                                                                                                                                               | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 85](.agent/requirements/requirements.md#requirement-85)   | search extra-hours requests using a student ID                                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 86](.agent/requirements/requirements.md#requirement-86)   | filter extra-hours requests by requesting Advisor, Coordinator decision, settlement option and settlement status                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 87](.agent/requirements/requirements.md#requirement-87)   | approve or reject an extra-hours request and provide a response note                                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 88](.agent/requirements/requirements.md#requirement-88)   | view a Coordinator-approved extra-hours request with its courses, credit hours, price per hour, subtotals and total cost                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 90](.agent/requirements/requirements.md#requirement-90)   | choose to pay an approved extra-hours request now or add its amount to my next university installment                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 91](.agent/requirements/requirements.md#requirement-91)   | choose my wallet or a third-party payment gateway and pay the approved extra-hours amount now                                                                                                                                                                                 | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 92](.agent/requirements/requirements.md#requirement-92)   | confirm that the approved extra-hours amount will be added to my next university installment                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 93](.agent/requirements/requirements.md#requirement-93)   | retry a failed or cancelled third-party gateway payment                                                                                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 94](.agent/requirements/requirements.md#requirement-94)   | view and download a payment receipt or deferred-payment confirmation                                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 95](.agent/requirements/requirements.md#requirement-95)   | view the status and decision history of an extra-hours request                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 96](.agent/requirements/requirements.md#requirement-96)   | withdraw an extra-hours request before Coordinator approval                                                                                                                                                                                                                   | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 97](.agent/requirements/requirements.md#requirement-97)   | view my extra-hours payment and deferred-charge history including each record's settlement option and status                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 98](.agent/requirements/requirements.md#requirement-98)   | view a list of extra-hours financial records                                                                                                                                                                                                                                  | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 99](.agent/requirements/requirements.md#requirement-99)   | search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference                                                                                                                                                       | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 100](.agent/requirements/requirements.md#requirement-100) | filter extra-hours financial records by date, settlement option and status                                                                                                                                                                                                    | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 101](.agent/requirements/requirements.md#requirement-101) | view and select an extra-hours financial record from the displayed search or filter results to open its details                                                                                                                                                               | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 102](.agent/requirements/requirements.md#requirement-102) | refund a paid extra-hours charge or cancel an unpaid deferred charge for an eligible cancelled request                                                                                                                                                                        | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 103](.agent/requirements/requirements.md#requirement-103) | create a graduation plan and assign every remaining course to the next Winter, Spring or Summer term                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 104](.agent/requirements/requirements.md#requirement-104) | update a graduation plan that I created while it is still a draft                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 105](.agent/requirements/requirements.md#requirement-105) | delete a graduation plan that I created while it is still a draft                                                                                                                                                                                                             | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 106](.agent/requirements/requirements.md#requirement-106) | save an unfinished graduation plan as a private draft                                                                                                                                                                                                                         | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 107](.agent/requirements/requirements.md#requirement-107) | submit a finalized graduation plan                                                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 108](.agent/requirements/requirements.md#requirement-108) | request an exit exam for an advising student who has exactly one remaining failed course that cannot be repeated before graduation                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 109](.agent/requirements/requirements.md#requirement-109) | approve or reject an exit-exam request and provide a response note                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 110](.agent/requirements/requirements.md#requirement-110) | view submitted graduation plans and their statuses                                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 111](.agent/requirements/requirements.md#requirement-111) | filter submitted graduation plans by status, Advisor and submission date                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 112](.agent/requirements/requirements.md#requirement-112) | search submitted graduation plans using a student ID or Advisor's name or GUC email                                                                                                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 113](.agent/requirements/requirements.md#requirement-113) | accept or reject a submitted graduation plan and provide a response note                                                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 114](.agent/requirements/requirements.md#requirement-114) | view my accepted graduation plan                                                                                                                                                                                                                                              | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 115](.agent/requirements/requirements.md#requirement-115) | view the status and Coordinator response for an exit-exam request submitted for me                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 116](.agent/requirements/requirements.md#requirement-116) | connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule                                                                                                                                                                      | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 117](.agent/requirements/requirements.md#requirement-117) | receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions and exit-exam decisions | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 118](.agent/requirements/requirements.md#requirement-118) | receive a warning email after remaining on probation for two consecutive semesters                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 119](.agent/requirements/requirements.md#requirement-119) | receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request                                                                                                                                           | Deferred full workflow; assignment notifications have component coverage, but slot-change submission/withdrawal does not. |
| [Req 120](.agent/requirements/requirements.md#requirement-120) | receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours or financial-reversal request requires action                                                                                                           | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 121](.agent/requirements/requirements.md#requirement-121) | receive reminders before the advising deadline for assigned schedules that remain open                                                                                                                                                                                        | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 122](.agent/requirements/requirements.md#requirement-122) | view a pending-work dashboard showing every student's workflow status, blocking step and requests awaiting action, grouped by student type, request type and Advisor                                                                                                          | Deferred full dashboard; roster status reads do not establish grouped pending-work coverage.                              |
| [Req 123](.agent/requirements/requirements.md#requirement-123) | view the automatically recorded history of schedule processing and reopening actions                                                                                                                                                                                          | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 124](.agent/requirements/requirements.md#requirement-124) | filter the schedule activity history by action type and date range                                                                                                                                                                                                            | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 125](.agent/requirements/requirements.md#requirement-125) | search the schedule activity history using a student ID or staff member's name or GUC email                                                                                                                                                                                   | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 126](.agent/requirements/requirements.md#requirement-126) | export the displayed schedule activity history                                                                                                                                                                                                                                | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |
| [Req 127](.agent/requirements/requirements.md#requirement-127) | export filtered extra-hours financial records                                                                                                                                                                                                                                 | Deferred: workflow unavailable in this branch; not tested by synthetic records or neighboring screens.                    |

## Evidence and cleanup

For each executed case record **date, actor, database/fixture setup, case ID, actual observation, evidence path and Pending/Passed/Failed/Deferred** in the acceptance checklist or a dated run log. Keep UI and API/automated subcases separate; do not mark a whole mixed case Passed if required subcases were skipped. The earlier Req58 passes remain historical and are not a pass for today's rehearsal.

Capture only fictional records; exclude passwords, OTPs, cookies and tokens. Show full student identity/term in export evidence. Record failed or skipped checks honestly. This guide was prepared from source and does not certify that a live evaluation has been performed.

Restore both Winter 2026 deadlines, reactivate Dina, add advisor-5 back, restore Mariam's advisor to Dr. Amr Farouk, and note any changed coordinator password. Reset tagged fixture state between conflicting passes; manually created evaluation records require their own cleanup or a fresh isolated database. Stop the app before cleanup, point all demo commands at the intended isolated database and clear local shell variables as described in the acceptance checklist.
