# Five-feature live walkthrough

Use a fresh local seed for a predictable walkthrough. All times and room
availability use Cairo time. Choose the local password once and use it for all
accounts in the [account reference](account-reference.md).

## Prepare once

1. Configure a local `BETTER_AUTH_SECRET` and `SEED_USER_PASSWORD` in
   `apps/api/.env`. Set `GEMINI_API_KEY` there for the assistant, and local
   Google OAuth client credentials if you want to show Calendar linking.
2. Point `MONGODB_URI` at a disposable local replica-set database and keep the
   same URI for seed and app startup. Then run `pnpm demo:init` and
   `pnpm dev`. The standard initializer enables the direct and circular swap
   fixtures and provisions builder and insights data.
3. Use two separate browser profiles for simultaneous logins. Sign in at a
   human pace because the local sign-in rate limit remains enabled.

## 1. Ask Chronos AI

Sign in as Omar Ahmed (`chronos.normal-student@student.guc.edu.eg`) and ask
Chronos AI a scheduling question, such as which room can fit a small study
group tomorrow. It reads the current Chronos data and returns available choices.
To let it create or cancel a booking, use the assistant's confirmation prompt.
This flow needs a local `GEMINI_API_KEY`.

## 2. Reserve a room

Using Omar's account, choose one of the returned intervals and request a
booking. Review the proposed room, time and purpose, then confirm. Open **My
reservations** to verify the booking. The seeded primary student also has a
completed booking from the previous Cairo date for history. Use a new interval
for the live reservation; search does not hold availability. Cancel the new
future booking from **My reservations** and confirm the cancelled entry remains
in the calendar history.

For the staff hall flow, sign in as Dr. Nadia Hassan
(`chronos.advisor@guc.edu.eg`) and open the seeded **Course planning workshop**
event. Submit a hall request for an available slot, then sign in as Dr. Karim
Mostafa (`chronos.coordinator@guc.edu.eg`) and approve it from the hall-request
queue. Live room bookings and event records persist by design and are not
restored by `pnpm demo:delete`.

The standard room catalogue includes LC-214 (8 seats, whiteboard), LC-216
(18 seats, whiteboard and projector), and LC-301 (60-seat lecture hall), in
Learning Commons with opening hours 08:00–21:00 Cairo time. Room booking is
available to normal students, advising students and advisors. The hall requires
an advisor or an eligible club head and staff approval.

If `GEMINI_API_KEY` is unavailable, use the **Reserve a room** page directly;
room booking does not depend on the assistant provider.

## 3. Confirm a smart schedule swap

Use Omar for the direct exchange, or sign in as Layla Farouk
(`chronos.marketplace-student-a@student.guc.edu.eg`) for the three-student
circle. The direct pair is Omar (Group 1 → 2) and Mina Youssef
(`chronos.normal-student-2@student.guc.edu.eg`, Group 2 → 1). The circular
match is Layla (1 → 2), Youssef Mansour (`chronos.marketplace-student-b@student.guc.edu.eg`, 2 → 3), and
Nour El-Din (`chronos.marketplace-student-c@student.guc.edu.eg`, 3 → 1). Review the match on **Swaps**
(`/requests`); each participant confirms from their own account before schedules
change. A successful exchange is stateful, so run `pnpm demo:delete` followed
by `pnpm demo:init` before repeating it.

## 4. Build an advising timetable

Use Dr. Dalia Mounir (`chronos.builder-advisor@guc.edu.eg`) and Mariam Fadel
(`chronos.builder-mariam@student.guc.edu.eg`). In the Advisor window, open
Mariam's advising timetable, preview the suggested groups, then apply the
recommendation. The preview does not change the schedule; applying saves a
private draft. Mark it ready for student review before checking the student
view in the second browser profile. Adel Fawzy
(`chronos.builder-coordinator@guc.edu.eg`) can perform the same staff flow.

## 5. Review academic insights

Use Dr. Sherif Mansour (`chronos.insights-advisor-a@guc.edu.eg`) or Dr. Laila
Abdelrahman (`chronos.insights-advisor-b@guc.edu.eg`) and open **Insights**.
The seeded cohort has varied histories, including consistent progress,
recovery, probation, repeated failures, and missing results. Select a student
to inspect the recommendation context. The 12 cohort accounts are listed in
the account reference; the primary advising student is not used as a synthetic
cohort record.

## Optional: review the finance summary

Sign in as Dr. Karim Mostafa
(`chronos.coordinator@guc.edu.eg`) and open the extra-hours finance summary.
The 100 bulk student ledgers provide a broad set of paid, deferred and reversed
records for summary/search coverage. The ordinary advising accounts provide
the shorter student wallet walkthrough, including different starting balances
and existing payment choices. Yara Hassan (`chronos.advising-student-12`) has
an EGP 250 balance, a failed EGP 600 gateway attempt and a separate cancelled
attempt ready to retry. Finance gateway integrations are sandboxed; this
walkthrough inspects seeded records and does not require a real payment.

## Reset between runs

The seeded swap fixtures are recreated by a fresh initialization. Live room
bookings and event records persist by design; the demo cleanup does not reset
them. Choose a new interval for another room booking. Stop the app before
running `pnpm demo:delete` and `pnpm demo:init` against the same local database.
Do not point seed or cleanup commands at a shared or production database.
