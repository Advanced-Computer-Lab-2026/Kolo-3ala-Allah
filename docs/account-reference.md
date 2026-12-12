# Account reference

`pnpm demo:init` creates local accounts with the password chosen in
`SEED_USER_PASSWORD`. It has no public signup. Use the exact email below; all
addresses use the same local password. This file describes the initialized
seed, including the builder and insights identities enabled by `pnpm demo:init`.
A clean isolated initialization currently creates 147 accounts: 7 Normal
Students, 129 Advising Students, 8 Advisors, 2 Coordinators and 1 Administrator.
An email collision with an untagged account may cause that individual fixture
to be skipped safely.

## Primary accounts

| Person            | Role             | Login                                         | Useful starting points                            |
| ----------------- | ---------------- | --------------------------------------------- | ------------------------------------------------- |
| Omar Ahmed        | Normal Student   | `chronos.normal-student@student.guc.edu.eg`   | Chat assistant, room booking, swaps, calendar     |
| Mohamed Salah     | Advising Student | `chronos.advising-student@student.guc.edu.eg` | Timetable, transcript, preferences, wallet        |
| Dr. Nadia Hassan  | Advisor          | `chronos.advisor@guc.edu.eg`                  | Advisees, draft schedules, room and hall requests |
| Dr. Karim Mostafa | Coordinator      | `chronos.coordinator@guc.edu.eg`              | Pending work, decisions, finance and insights     |
| Salma Adel        | Administrator    | `chronos.administrator@guc.edu.eg`            | Terms, courses, offerings, account and room setup |

These unnumbered addresses are the stable primary logins. If an old local
database has the tagged bulk-finance account `chronos.finance-demo-student-N`,
the next `pnpm demo:init` migrates that same account in place to
`chronos.finance-student-NNN`; its user ID, profile, ledger and password stay
the same. An untagged account using the old address is never changed.

## Other initialized accounts

| Role / use                                                 | Person or range                                                                                                                                                                                                                      | Login                                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Normal Student, direct swap partner                        | Mina Youssef                                                                                                                                                                                                                         | `chronos.normal-student-2@student.guc.edu.eg`                                                                                          |
| Normal Students, circular swap                             | Layla Farouk; Youssef Mansour; Nour El-Din                                                                                                                                                                                           | `chronos.marketplace-student-a`, `chronos.marketplace-student-b`, `chronos.marketplace-student-c` at `@student.guc.edu.eg`             |
| Advising Students, varied schedule and notification states | Mariam El-Sayed, Youssef Ali, Nour Ibrahim, Laila Samir, Ahmed Tarek, Farida Mahmoud, Hana Khaled, Adam Sherif, Dina Hossam, Yara Hassan, Salma Nasser, Mariam Samir, Rana Nabil, Rania Sobhy, Karim Fawzy, Dalia Fathy, Hossam Reda | `chronos.advising-student-2` through `chronos.advising-student-18` at `@student.guc.edu.eg`                                            |
| Advisors                                                   | Dr. Amr Farouk, Dr. Manal Youssef, Dr. Hany Adel, Dr. Tamer Ibrahim                                                                                                                                                                  | `chronos.advisor-2` through `chronos.advisor-5` at `@guc.edu.eg`                                                                       |
| Bulk finance search and summary records                    | 100 advising students with distinct profiles and ledgers                                                                                                                                                                             | `chronos.finance-student-001` through `chronos.finance-student-100@student.guc.edu.eg`                                                 |
| Builder scenario                                           | Dr. Dalia Mounir (Advisor), Adel Fawzy (Coordinator), Mariam Fadel (Advising Student)                                                                                                                                                | `chronos.builder-advisor@guc.edu.eg`, `chronos.builder-coordinator@guc.edu.eg`, `chronos.builder-mariam@student.guc.edu.eg`            |
| Insights cohort                                            | Dr. Sherif Mansour and Dr. Laila Abdelrahman; 12 students with varied academic histories                                                                                                                                             | `chronos.insights-advisor-a` and `chronos.insights-advisor-b` at `@guc.edu.eg`; `chronos.insights-<scenario>` at `@student.guc.edu.eg` |

The 12 insights scenario suffixes are `strong`, `recovered`, `new-probation`,
`repeat-fail`, `behind-hours`, `missing-rpw`, `normal-ontrack`, `no-results`,
`extra-a1`, `extra-b1`, `extra-b2`, and `normal-dmet`. The accounts are separate
so the cohort data can show different results without changing the primary
student's history.

The advising-student range uses the same login suffix as the actor key; names
and workflow states are defined by `apps/api/src/infrastructure/demo-fixtures.ts`.
The finance aliases preserve the legacy email-to-person association while
removing implementation labels from the current login addresses. The complete
roster below lists each of the 100 finance accounts separately.

## Complete login roster

The summary above gives the five primary accounts and role-focused paths. This roster enumerates every additional login created by the standard local initializer. Each listed account uses the local password selected for seeding.

### Other Normal Students

| Person          | Role           | Login                                              | Starting point                                               |
| --------------- | -------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| Mina Youssef    | Normal Student | `chronos.normal-student-2@student.guc.edu.eg`      | Processed Group 2; direct Group 2 → 1 swap                   |
| Layla Farouk    | Normal Student | `chronos.marketplace-student-a@student.guc.edu.eg` | Processed Group 1; requests Group 2 in a three-student match |
| Youssef Mansour | Normal Student | `chronos.marketplace-student-b@student.guc.edu.eg` | Processed Group 2; requests Group 3 in a three-student match |
| Nour El-Din     | Normal Student | `chronos.marketplace-student-c@student.guc.edu.eg` | Processed Group 3; requests Group 1 in a three-student match |

### Automatic builder accounts

| Person           | Role             | Login                                       | Starting point                                                                         |
| ---------------- | ---------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| Dr. Dalia Mounir | Advisor          | `chronos.builder-advisor@guc.edu.eg`        | Assigned Advisor for the builder student; can preview and apply the advising timetable |
| Adel Fawzy       | Coordinator      | `chronos.builder-coordinator@guc.edu.eg`    | Can preview and apply the same advising timetable and release it for student review    |
| Mariam Fadel     | Advising Student | `chronos.builder-mariam@student.guc.edu.eg` | CS, semester 5; seeded draft across CSEN 531–533 with a saved Thursday-off preference  |

### Advising students: keys 2 through 18

Each account is an Advising Student. All share the local seed password. The third column records the notable starting workflow from the corresponding fixture.

| Person          | Login                                            | Starting point                                                            |
| --------------- | ------------------------------------------------ | ------------------------------------------------------------------------- |
| Mariam El-Sayed | `chronos.advising-student-2@student.guc.edu.eg`  | Processed schedule; accepted graduation plan                              |
| Youssef Ali     | `chronos.advising-student-3@student.guc.edu.eg`  | Incomplete draft timetable                                                |
| Nour Ibrahim    | `chronos.advising-student-4@student.guc.edu.eg`  | Reopened schedule, hidden from student                                    |
| Laila Samir     | `chronos.advising-student-5@student.guc.edu.eg`  | No schedule; inactive enrollment                                          |
| Ahmed Tarek     | `chronos.advising-student-6@student.guc.edu.eg`  | Submitted graduation plan awaiting Coordinator decision                   |
| Farida Mahmoud  | `chronos.advising-student-7@student.guc.edu.eg`  | Review release with pending approval and a pending exit exam              |
| Hana Khaled     | `chronos.advising-student-8@student.guc.edu.eg`  | Stale release; pending exit-exam request                                  |
| Adam Sherif     | `chronos.advising-student-9@student.guc.edu.eg`  | Review-ready schedule; submitted graduation plan                          |
| Dina Hossam     | `chronos.advising-student-10@student.guc.edu.eg` | Processed schedule                                                        |
| Salma Nasser    | `chronos.advising-student-11@student.guc.edu.eg` | Slot comparison, pending and decided changes, and a draft graduation plan |
| Yara Hassan     | `chronos.advising-student-12@student.guc.edu.eg` | EGP 250 wallet; failed and cancelled gateway attempts                     |
| Mariam Samir    | `chronos.advising-student-13@student.guc.edu.eg` | Draft timetable, extra-hours cases, and an approved exit exam             |
| Rana Nabil      | `chronos.advising-student-14@student.guc.edu.eg` | Course-slot assignment and a declined exit exam                           |
| Rania Sobhy     | `chronos.advising-student-15@student.guc.edu.eg` | Probation warning example                                                 |
| Karim Fawzy     | `chronos.advising-student-16@student.guc.edu.eg` | Probation warning; cancellation and refund examples                       |
| Dalia Fathy     | `chronos.advising-student-17@student.guc.edu.eg` | Probation warning example                                                 |
| Hossam Reda     | `chronos.advising-student-18@student.guc.edu.eg` | Advising-deadline reminder schedule                                       |

### Additional Advisors

Each account has the Advisor role.

| Person            | Login                          | Starting point                                         |
| ----------------- | ------------------------------ | ------------------------------------------------------ |
| Dr. Amr Farouk    | `chronos.advisor-2@guc.edu.eg` | Assigned demo advising roster; general staff workflows |
| Dr. Manal Youssef | `chronos.advisor-3@guc.edu.eg` | Assigned demo advising roster; staff workflow coverage |
| Dr. Hany Adel     | `chronos.advisor-4@guc.edu.eg` | Assigned demo advising roster; staff workflow coverage |
| Dr. Tamer Ibrahim | `chronos.advisor-5@guc.edu.eg` | Assigned demo advising roster; staff workflow coverage |

### Insights cohort

Each row has a seeded academic history for the named analysis case. Two are Normal Students; the others are Advising Students.

| Person                | Role             | Login                                                | Starting point                  |
| --------------------- | ---------------- | ---------------------------------------------------- | ------------------------------- |
| Dr. Sherif Mansour    | Advisor          | `chronos.insights-advisor-a@guc.edu.eg`              | Advisor for the insights cohort |
| Dr. Laila Abdelrahman | Advisor          | `chronos.insights-advisor-b@guc.edu.eg`              | Advisor for the insights cohort |
| Nourhan El-Masry      | Advising Student | `chronos.insights-strong@student.guc.edu.eg`         | Consistently strong history     |
| Tarek El-Gendy        | Advising Student | `chronos.insights-recovered@student.guc.edu.eg`      | Probation recovery              |
| Yasmine Barakat       | Advising Student | `chronos.insights-new-probation@student.guc.edu.eg`  | New probation                   |
| Mostafa Hegazy        | Advising Student | `chronos.insights-repeat-fail@student.guc.edu.eg`    | Repeated course failures        |
| Ziad El-Kholy         | Advising Student | `chronos.insights-behind-hours@student.guc.edu.eg`   | Behind expected credit hours    |
| Habiba El-Shazly      | Advising Student | `chronos.insights-missing-rpw@student.guc.edu.eg`    | Missing RPW / English history   |
| Seif El-Din Nassar    | Normal Student   | `chronos.insights-normal-ontrack@student.guc.edu.eg` | Normal on-track history         |
| Malak Abdelaziz       | Advising Student | `chronos.insights-no-results@student.guc.edu.eg`     | No course results               |
| Kareem El-Sawy        | Advising Student | `chronos.insights-extra-a1@student.guc.edu.eg`       | Cohort member                   |
| Salma El-Banna        | Advising Student | `chronos.insights-extra-b1@student.guc.edu.eg`       | Cohort member                   |
| Omar El-Sherbiny      | Advising Student | `chronos.insights-extra-b2@student.guc.edu.eg`       | Cohort member                   |
| Jana El-Naggar        | Normal Student   | `chronos.insights-normal-dmet@student.guc.edu.eg`    | Normal DMET cohort member       |

### Finance summary accounts

Each account is an Advising Student and has one seeded bulk finance record. The login number is three digits. The payment status is determined by the row: paid for 001–004 within each group of eight, deferred for 005–006, and reversed/cancelled for 007–008; the same eight-record pattern repeats. Student identities retain the `finance-demo-student-N` internal seed key so existing profiles and ledger ownership are not lost.

| Person           | Login                                            | Starting finance record     |
| ---------------- | ------------------------------------------------ | --------------------------- |
| Yasmine Khalil   | `chronos.finance-student-001@student.guc.edu.eg` | Paid extra-hours record     |
| Omar Khalil      | `chronos.finance-student-002@student.guc.edu.eg` | Paid extra-hours record     |
| Nourhan Khalil   | `chronos.finance-student-003@student.guc.edu.eg` | Paid extra-hours record     |
| Tarek Khalil     | `chronos.finance-student-004@student.guc.edu.eg` | Paid extra-hours record     |
| Salma Khalil     | `chronos.finance-student-005@student.guc.edu.eg` | Deferred extra-hours record |
| Karim Khalil     | `chronos.finance-student-006@student.guc.edu.eg` | Deferred extra-hours record |
| Farah Khalil     | `chronos.finance-student-007@student.guc.edu.eg` | Reversed extra-hours record |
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

## Local services

- Web app: `http://localhost:5173`
- Mailpit, when the local mail service is running: `http://localhost:8025`
- The AI assistant needs a local `GEMINI_API_KEY` in the API environment.
- Google Calendar linking needs locally configured Google OAuth credentials.

Never put local passwords, API keys or OAuth secrets in this reference. Keep
the seed database local and disposable; `pnpm demo:delete` removes records
owned by the demo seed tag.
