# Account reference

Run `pnpm demo:init` against a disposable local MongoDB replica set. New
accounts share the password in `SEED_USER_PASSWORD`. A rerun keeps existing
passwords and fills missing fixtures. A clean run creates 148 accounts across
the five roles.
Use the [live walkthrough](feature-walkthrough.md) for startup, integrations and reset.

## 1. Core workflows by role

Start with the primary accounts for actions and prepared scenarios. Secondary
accounts provide additional roster or access coverage. Dedicated feature
participants are listed in section 2.

### Normal Students

#### Primary accounts

| Person       | Login                                         | Use this account for                                                                                           |
| ------------ | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Omar Ahmed   | `chronos.normal-student@student.guc.edu.eg`   | Processed Group 1 timetable, schedule exports, room booking, Calendar linking and a compatible swap with Mina. |
| Mina Youssef | `chronos.normal-student-2@student.guc.edu.eg` | Processed Group 2; direct Group 2 → 1 swap                                                                     |
| Hana Adel    | `chronos.normal-student-3@student.guc.edu.eg` | Processed DMET Group 2; request for Group 1 with an incompatible course set for Omar's swap.                   |

Use the direct exchange for the matching-schedule case. Mina's request history
includes withdrawn and expired records. Compare Mina's request with Hana's
request. Hana asks for the same group but is absent from Omar's eligible matches.

#### Secondary accounts

None.

### Advising Students

#### Primary accounts

| Person          | Login                                            | Use this account for                                                                                                            |
| --------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Mohamed Salah   | `chronos.advising-student@student.guc.edu.eg`    | Probation, mandatory repeat, review-ready timetable, transcript, preferences and wallet with funded payment and deferral cases. |
| Mariam El-Sayed | `chronos.advising-student-2@student.guc.edu.eg`  | Processed schedule, accepted graduation plan and a paginated inbox with mixed read states.                                      |
| Youssef Ali     | `chronos.advising-student-3@student.guc.edu.eg`  | Incomplete draft timetable                                                                                                      |
| Nour Ibrahim    | `chronos.advising-student-4@student.guc.edu.eg`  | Reopened schedule, hidden from student                                                                                          |
| Laila Samir     | `chronos.advising-student-5@student.guc.edu.eg`  | No schedule; inactive enrollment                                                                                                |
| Ahmed Tarek     | `chronos.advising-student-6@student.guc.edu.eg`  | Submitted graduation plan awaiting Coordinator decision                                                                         |
| Farida Mahmoud  | `chronos.advising-student-7@student.guc.edu.eg`  | Review release with pending approval and a pending exit exam                                                                    |
| Hana Khaled     | `chronos.advising-student-8@student.guc.edu.eg`  | Stale release; pending exit-exam request                                                                                        |
| Adam Sherif     | `chronos.advising-student-9@student.guc.edu.eg`  | Review-ready schedule; submitted graduation plan                                                                                |
| Dina Hossam     | `chronos.advising-student-10@student.guc.edu.eg` | Processed timetable and a failed remaining course for the exit-exam request workflow.                                           |
| Salma Nasser    | `chronos.advising-student-11@student.guc.edu.eg` | Slot comparison, pending and decided changes, and a draft graduation plan                                                       |
| Yara Hassan     | `chronos.advising-student-12@student.guc.edu.eg` | EGP 250 wallet; failed and cancelled gateway attempts                                                                           |
| Mariam Samir    | `chronos.advising-student-13@student.guc.edu.eg` | Draft timetable, extra-hours cases, and an approved exit exam                                                                   |
| Rana Nabil      | `chronos.advising-student-14@student.guc.edu.eg` | Course-slot assignment and a declined exit exam                                                                                 |
| Rania Sobhy     | `chronos.advising-student-15@student.guc.edu.eg` | Probation warning history over regular terms.                                                                                   |
| Karim Fawzy     | `chronos.advising-student-16@student.guc.edu.eg` | Probation warning; cancellation and refund examples                                                                             |
| Dalia Fathy     | `chronos.advising-student-17@student.guc.edu.eg` | Probation history interrupted by a result outside the regular-term sequence.                                                    |
| Hossam Reda     | `chronos.advising-student-18@student.guc.edu.eg` | Advising-deadline reminder schedule                                                                                             |

Use the prepared records across these accounts to show prerequisites and
eligibility, no schedule, incomplete and completed drafts, student review,
processing, and accepted, draft and submitted graduation plans. Hana and
Farida have separate pending exit-exam requests for approval and rejection.

#### Secondary accounts

None. The extra-hours ledger population is listed under [Finance summary](#finance-summary-optional).

### Advisors

#### Primary accounts

| Person           | Login                          | Use this account for                                                                                                     |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Dr. Nadia Hassan | `chronos.advisor@guc.edu.eg`   | Assigned advisees, timetable review, slot-change comparison, graduation planning, extra-hours requests and hall booking. |
| Dr. Amr Farouk   | `chronos.advisor-2@guc.edu.eg` | Second Advisor for assigned-versus-unassigned roster and review access.                                                  |

#### Secondary accounts

| Person            | Login                          | Use this account for                    |
| ----------------- | ------------------------------ | --------------------------------------- |
| Dr. Manal Youssef | `chronos.advisor-3@guc.edu.eg` | Additional Advisor and roster coverage. |
| Dr. Hany Adel     | `chronos.advisor-4@guc.edu.eg` | Additional Advisor and roster coverage. |
| Dr. Tamer Ibrahim | `chronos.advisor-5@guc.edu.eg` | Additional Advisor and roster coverage. |

### Coordinators

#### Primary accounts

| Person            | Login                            | Use this account for                                                                                 |
| ----------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Dr. Karim Mostafa | `chronos.coordinator@guc.edu.eg` | Pending work, request decisions, processing history and exports, finance records and room oversight. |

#### Secondary accounts

None.

### Administrators

#### Primary accounts

| Person     | Login                              | Use this account for                                                                              |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| Salma Adel | `chronos.administrator@guc.edu.eg` | Terms, catalogue, offerings, capacity and publishing, account access, clubs, rooms and oversight. |

#### Secondary accounts

None.

## 2. Extra features

### Chronos AI

| Person           | Login                                       | Use this account for                                                                                       |
| ---------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Omar Ahmed       | `chronos.normal-student@student.guc.edu.eg` | Ask about the processed timetable or find a room. Confirm a booking or cancellation through the assistant. |
| Dr. Nadia Hassan | `chronos.advisor@guc.edu.eg`                | Ask about approved Advisor workflows, such as requesting a hall from an event.                             |

### Room booking and Events

| Person            | Login                                         | Use this account for                                                                                |
| ----------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Omar Ahmed        | `chronos.normal-student@student.guc.edu.eg`   | Book a study room, find the exact booking, then cancel it. History starts with a completed booking. |
| Mohamed Salah     | `chronos.advising-student@student.guc.edu.eg` | View separate booking history and verify that another student's booking stays private.              |
| Dr. Nadia Hassan  | `chronos.advisor@guc.edu.eg`                  | Open Course planning workshop in Events and request a hall.                                         |
| Dr. Karim Mostafa | `chronos.coordinator@guc.edu.eg`              | Review the hall queue and approve or reject a request.                                              |
| Salma Adel        | `chronos.administrator@guc.edu.eg`            | Manage the catalogue, room permissions and booking limits.                                          |

Learning Commons rooms LC-214 and LC-216 accept direct reservations. LC-301
requires staff approval. Advisor Events and club heads use the same hall workflow.

### Smart schedule swap

| Person          | Login                                              | Use this account for                                         |
| --------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Omar Ahmed      | `chronos.normal-student@student.guc.edu.eg`        | Direct exchange: Group 1 → 2.                                |
| Mina Youssef    | `chronos.normal-student-2@student.guc.edu.eg`      | Direct exchange: Group 2 → 1.                                |
| Layla Farouk    | `chronos.marketplace-student-a@student.guc.edu.eg` | Processed Group 1; requests Group 2 in a three-student match |
| Youssef Mansour | `chronos.marketplace-student-b@student.guc.edu.eg` | Processed Group 2; requests Group 3 in a three-student match |
| Nour El-Din     | `chronos.marketplace-student-c@student.guc.edu.eg` | Processed Group 3; requests Group 1 in a three-student match |

### Automatic advising timetable builder

| Person           | Login                                       | Use this account for                                                                   |
| ---------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| Dr. Dalia Mounir | `chronos.builder-advisor@guc.edu.eg`        | Assigned Advisor for the builder student; can preview and apply the advising timetable |
| Adel Fawzy       | `chronos.builder-coordinator@guc.edu.eg`    | Can preview and apply the same advising timetable and release it for student review    |
| Mariam Fadel     | `chronos.builder-mariam@student.guc.edu.eg` | CS, semester 5; seeded draft across CSEN 531–533 with a saved Thursday-off preference  |

### Academic insights

| Person                | Login                                                | Scenario                                                   | Role             |
| --------------------- | ---------------------------------------------------- | ---------------------------------------------------------- | ---------------- |
| Dr. Sherif Mansour    | `chronos.insights-advisor-a@guc.edu.eg`              | Advisor for the insights cohort                            | Advisor          |
| Dr. Laila Abdelrahman | `chronos.insights-advisor-b@guc.edu.eg`              | Advisor for the insights cohort                            | Advisor          |
| Nourhan El-Masry      | `chronos.insights-strong@student.guc.edu.eg`         | Consistently strong history                                | Advising Student |
| Tarek El-Gendy        | `chronos.insights-recovered@student.guc.edu.eg`      | Probation recovery                                         | Advising Student |
| Yasmine Barakat       | `chronos.insights-new-probation@student.guc.edu.eg`  | New probation                                              | Advising Student |
| Mostafa Hegazy        | `chronos.insights-repeat-fail@student.guc.edu.eg`    | Repeated course failures                                   | Advising Student |
| Ziad El-Kholy         | `chronos.insights-behind-hours@student.guc.edu.eg`   | Behind expected credit hours                               | Advising Student |
| Habiba El-Shazly      | `chronos.insights-missing-rpw@student.guc.edu.eg`    | Missing RPW / English history                              | Advising Student |
| Seif El-Din Nassar    | `chronos.insights-normal-ontrack@student.guc.edu.eg` | Normal on-track history                                    | Normal Student   |
| Malak Abdelaziz       | `chronos.insights-no-results@student.guc.edu.eg`     | No course results                                          | Advising Student |
| Kareem El-Sawy        | `chronos.insights-extra-a1@student.guc.edu.eg`       | Processed schedule and advisor-cohort trend coverage.      | Advising Student |
| Salma El-Banna        | `chronos.insights-extra-b1@student.guc.edu.eg`       | Reopened schedule and advisor-cohort trend coverage.       | Advising Student |
| Omar El-Sherbiny      | `chronos.insights-extra-b2@student.guc.edu.eg`       | Awaiting payment choice and advisor-cohort trend coverage. | Advising Student |
| Jana El-Naggar        | `chronos.insights-normal-dmet@student.guc.edu.eg`    | Normal DMET cohort member                                  | Normal Student   |

Compare both Advisor scopes. The primary Coordinator can inspect the broader
cohort, including students without an assigned Advisor.

### Finance summary (optional)

#### Primary accounts

| Person            | Login                                            | Use this account for                                                      |
| ----------------- | ------------------------------------------------ | ------------------------------------------------------------------------- |
| Dr. Karim Mostafa | `chronos.coordinator@guc.edu.eg`                 | Open the finance summary, filter financial records and export the result. |
| Mohamed Salah     | `chronos.advising-student@student.guc.edu.eg`    | Show the student wallet, payment choices, receipts and deferral.          |
| Yasmine Khalil    | `chronos.finance-student-001@student.guc.edu.eg` | Paid extra-hours record                                                   |
| Salma Khalil      | `chronos.finance-student-005@student.guc.edu.eg` | Deferred extra-hours record                                               |
| Farah Khalil      | `chronos.finance-student-007@student.guc.edu.eg` | Reversed extra-hours record                                               |

#### Secondary accounts

The remaining 97 ledger accounts provide coverage for filtering, history and
large exports. Their records are available from the Coordinator account.

<details>
<summary>Full secondary finance roster</summary>

| Person           | Login                                            | Use this account for        |
| ---------------- | ------------------------------------------------ | --------------------------- |
| Omar Khalil      | `chronos.finance-student-002@student.guc.edu.eg` | Paid extra-hours record     |
| Nourhan Khalil   | `chronos.finance-student-003@student.guc.edu.eg` | Paid extra-hours record     |
| Tarek Khalil     | `chronos.finance-student-004@student.guc.edu.eg` | Paid extra-hours record     |
| Karim Khalil     | `chronos.finance-student-006@student.guc.edu.eg` | Deferred extra-hours record |
| Amr Khalil       | `chronos.finance-student-008@student.guc.edu.eg` | Reversed extra-hours record |
| Dina Khalil      | `chronos.finance-student-009@student.guc.edu.eg` | Paid extra-hours record     |
| Hany Khalil      | `chronos.finance-student-010@student.guc.edu.eg` | Paid extra-hours record     |
| Mariam Khalil    | `chronos.finance-student-011@student.guc.edu.eg` | Paid extra-hours record     |
| Seif Khalil      | `chronos.finance-student-012@student.guc.edu.eg` | Paid extra-hours record     |
| Laila Khalil     | `chronos.finance-student-013@student.guc.edu.eg` | Deferred extra-hours record |
| Hossam Khalil    | `chronos.finance-student-014@student.guc.edu.eg` | Deferred extra-hours record |
| Nada Khalil      | `chronos.finance-student-015@student.guc.edu.eg` | Reversed extra-hours record |
| Malak Khalil     | `chronos.finance-student-016@student.guc.edu.eg` | Reversed extra-hours record |
| Fady Khalil      | `chronos.finance-student-017@student.guc.edu.eg` | Paid extra-hours record     |
| Rania Khalil     | `chronos.finance-student-018@student.guc.edu.eg` | Paid extra-hours record     |
| Bassem Khalil    | `chronos.finance-student-019@student.guc.edu.eg` | Paid extra-hours record     |
| Jana Khalil      | `chronos.finance-student-020@student.guc.edu.eg` | Paid extra-hours record     |
| Youssef Khalil   | `chronos.finance-student-021@student.guc.edu.eg` | Deferred extra-hours record |
| Reem Khalil      | `chronos.finance-student-022@student.guc.edu.eg` | Deferred extra-hours record |
| Mina Khalil      | `chronos.finance-student-023@student.guc.edu.eg` | Reversed extra-hours record |
| Habiba Khalil    | `chronos.finance-student-024@student.guc.edu.eg` | Reversed extra-hours record |
| Khaled Khalil    | `chronos.finance-student-025@student.guc.edu.eg` | Paid extra-hours record     |
| Yasmine El-Sayed | `chronos.finance-student-026@student.guc.edu.eg` | Paid extra-hours record     |
| Omar El-Sayed    | `chronos.finance-student-027@student.guc.edu.eg` | Paid extra-hours record     |
| Nourhan El-Sayed | `chronos.finance-student-028@student.guc.edu.eg` | Paid extra-hours record     |
| Tarek El-Sayed   | `chronos.finance-student-029@student.guc.edu.eg` | Deferred extra-hours record |
| Salma El-Sayed   | `chronos.finance-student-030@student.guc.edu.eg` | Deferred extra-hours record |
| Karim El-Sayed   | `chronos.finance-student-031@student.guc.edu.eg` | Reversed extra-hours record |
| Farah El-Sayed   | `chronos.finance-student-032@student.guc.edu.eg` | Reversed extra-hours record |
| Amr El-Sayed     | `chronos.finance-student-033@student.guc.edu.eg` | Paid extra-hours record     |
| Dina El-Sayed    | `chronos.finance-student-034@student.guc.edu.eg` | Paid extra-hours record     |
| Hany El-Sayed    | `chronos.finance-student-035@student.guc.edu.eg` | Paid extra-hours record     |
| Mariam El-Sayed  | `chronos.finance-student-036@student.guc.edu.eg` | Paid extra-hours record     |
| Seif El-Sayed    | `chronos.finance-student-037@student.guc.edu.eg` | Deferred extra-hours record |
| Laila El-Sayed   | `chronos.finance-student-038@student.guc.edu.eg` | Deferred extra-hours record |
| Hossam El-Sayed  | `chronos.finance-student-039@student.guc.edu.eg` | Reversed extra-hours record |
| Nada El-Sayed    | `chronos.finance-student-040@student.guc.edu.eg` | Reversed extra-hours record |
| Malak El-Sayed   | `chronos.finance-student-041@student.guc.edu.eg` | Paid extra-hours record     |
| Fady El-Sayed    | `chronos.finance-student-042@student.guc.edu.eg` | Paid extra-hours record     |
| Rania El-Sayed   | `chronos.finance-student-043@student.guc.edu.eg` | Paid extra-hours record     |
| Bassem El-Sayed  | `chronos.finance-student-044@student.guc.edu.eg` | Paid extra-hours record     |
| Jana El-Sayed    | `chronos.finance-student-045@student.guc.edu.eg` | Deferred extra-hours record |
| Youssef El-Sayed | `chronos.finance-student-046@student.guc.edu.eg` | Deferred extra-hours record |
| Reem El-Sayed    | `chronos.finance-student-047@student.guc.edu.eg` | Reversed extra-hours record |
| Mina El-Sayed    | `chronos.finance-student-048@student.guc.edu.eg` | Reversed extra-hours record |
| Habiba El-Sayed  | `chronos.finance-student-049@student.guc.edu.eg` | Paid extra-hours record     |
| Khaled El-Sayed  | `chronos.finance-student-050@student.guc.edu.eg` | Paid extra-hours record     |
| Yasmine Fathy    | `chronos.finance-student-051@student.guc.edu.eg` | Paid extra-hours record     |
| Omar Fathy       | `chronos.finance-student-052@student.guc.edu.eg` | Paid extra-hours record     |
| Nourhan Fathy    | `chronos.finance-student-053@student.guc.edu.eg` | Deferred extra-hours record |
| Tarek Fathy      | `chronos.finance-student-054@student.guc.edu.eg` | Deferred extra-hours record |
| Salma Fathy      | `chronos.finance-student-055@student.guc.edu.eg` | Reversed extra-hours record |
| Karim Fathy      | `chronos.finance-student-056@student.guc.edu.eg` | Reversed extra-hours record |
| Farah Fathy      | `chronos.finance-student-057@student.guc.edu.eg` | Paid extra-hours record     |
| Amr Fathy        | `chronos.finance-student-058@student.guc.edu.eg` | Paid extra-hours record     |
| Dina Fathy       | `chronos.finance-student-059@student.guc.edu.eg` | Paid extra-hours record     |
| Hany Fathy       | `chronos.finance-student-060@student.guc.edu.eg` | Paid extra-hours record     |
| Mariam Fathy     | `chronos.finance-student-061@student.guc.edu.eg` | Deferred extra-hours record |
| Seif Fathy       | `chronos.finance-student-062@student.guc.edu.eg` | Deferred extra-hours record |
| Laila Fathy      | `chronos.finance-student-063@student.guc.edu.eg` | Reversed extra-hours record |
| Hossam Fathy     | `chronos.finance-student-064@student.guc.edu.eg` | Reversed extra-hours record |
| Nada Fathy       | `chronos.finance-student-065@student.guc.edu.eg` | Paid extra-hours record     |
| Malak Fathy      | `chronos.finance-student-066@student.guc.edu.eg` | Paid extra-hours record     |
| Fady Fathy       | `chronos.finance-student-067@student.guc.edu.eg` | Paid extra-hours record     |
| Rania Fathy      | `chronos.finance-student-068@student.guc.edu.eg` | Paid extra-hours record     |
| Bassem Fathy     | `chronos.finance-student-069@student.guc.edu.eg` | Deferred extra-hours record |
| Jana Fathy       | `chronos.finance-student-070@student.guc.edu.eg` | Deferred extra-hours record |
| Youssef Fathy    | `chronos.finance-student-071@student.guc.edu.eg` | Reversed extra-hours record |
| Reem Fathy       | `chronos.finance-student-072@student.guc.edu.eg` | Reversed extra-hours record |
| Mina Fathy       | `chronos.finance-student-073@student.guc.edu.eg` | Paid extra-hours record     |
| Habiba Fathy     | `chronos.finance-student-074@student.guc.edu.eg` | Paid extra-hours record     |
| Khaled Fathy     | `chronos.finance-student-075@student.guc.edu.eg` | Paid extra-hours record     |
| Yasmine Hassan   | `chronos.finance-student-076@student.guc.edu.eg` | Paid extra-hours record     |
| Omar Hassan      | `chronos.finance-student-077@student.guc.edu.eg` | Deferred extra-hours record |
| Nourhan Hassan   | `chronos.finance-student-078@student.guc.edu.eg` | Deferred extra-hours record |
| Tarek Hassan     | `chronos.finance-student-079@student.guc.edu.eg` | Reversed extra-hours record |
| Salma Hassan     | `chronos.finance-student-080@student.guc.edu.eg` | Reversed extra-hours record |
| Karim Hassan     | `chronos.finance-student-081@student.guc.edu.eg` | Paid extra-hours record     |
| Farah Hassan     | `chronos.finance-student-082@student.guc.edu.eg` | Paid extra-hours record     |
| Amr Hassan       | `chronos.finance-student-083@student.guc.edu.eg` | Paid extra-hours record     |
| Dina Hassan      | `chronos.finance-student-084@student.guc.edu.eg` | Paid extra-hours record     |
| Hany Hassan      | `chronos.finance-student-085@student.guc.edu.eg` | Deferred extra-hours record |
| Mariam Hassan    | `chronos.finance-student-086@student.guc.edu.eg` | Deferred extra-hours record |
| Seif Hassan      | `chronos.finance-student-087@student.guc.edu.eg` | Reversed extra-hours record |
| Laila Hassan     | `chronos.finance-student-088@student.guc.edu.eg` | Reversed extra-hours record |
| Hossam Hassan    | `chronos.finance-student-089@student.guc.edu.eg` | Paid extra-hours record     |
| Nada Hassan      | `chronos.finance-student-090@student.guc.edu.eg` | Paid extra-hours record     |
| Malak Hassan     | `chronos.finance-student-091@student.guc.edu.eg` | Paid extra-hours record     |
| Fady Hassan      | `chronos.finance-student-092@student.guc.edu.eg` | Paid extra-hours record     |
| Rania Hassan     | `chronos.finance-student-093@student.guc.edu.eg` | Deferred extra-hours record |
| Bassem Hassan    | `chronos.finance-student-094@student.guc.edu.eg` | Deferred extra-hours record |
| Jana Hassan      | `chronos.finance-student-095@student.guc.edu.eg` | Reversed extra-hours record |
| Youssef Hassan   | `chronos.finance-student-096@student.guc.edu.eg` | Reversed extra-hours record |
| Reem Hassan      | `chronos.finance-student-097@student.guc.edu.eg` | Paid extra-hours record     |
| Mina Hassan      | `chronos.finance-student-098@student.guc.edu.eg` | Paid extra-hours record     |
| Habiba Hassan    | `chronos.finance-student-099@student.guc.edu.eg` | Paid extra-hours record     |
| Khaled Hassan    | `chronos.finance-student-100@student.guc.edu.eg` | Paid extra-hours record     |

</details>
