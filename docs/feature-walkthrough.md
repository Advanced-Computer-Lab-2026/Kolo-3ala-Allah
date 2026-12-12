# Live feature walkthrough

Use the [account reference](account-reference.md) for the full roster, including
the primary accounts for each core role and the participants for each feature.

## Prepare the local app

1. Point `MONGODB_URI` in `apps/api/.env` to a disposable local replica-set
   database. Set `BETTER_AUTH_SECRET` and `SEED_USER_PASSWORD` there.
2. Run `pnpm demo:init`, then `pnpm dev`. Initialization creates the accounts
   and academic records before preparing the rooms, swap matches, timetable
   builder and insights cohort.
3. For live AI, set `GEMINI_API_KEY`. For email, Stripe sandbox Checkout, or
   Calendar consent and sync, follow the [authentication](authentication.md),
   [core acceptance scenarios](test-scenarios.md) and
   [Google Calendar setup](google-calendar.md).
4. Use separate browser profiles for workflows requiring two users. Sign in
   at a normal pace because the authentication rate limit remains active.

## 1. Ask Chronos AI

Sign in as Omar Ahmed (`chronos.normal-student@student.guc.edu.eg`). Ask for
tomorrow's study rooms for a small group, or ask about the current timetable.
The assistant uses the signed-in account's live data. Booking or cancelling
requires confirmation in the assistant panel.

## 2. Book a room and approve an event hall

1. As Omar Ahmed (`chronos.normal-student@student.guc.edu.eg`), open
   **Room booking → Reserve a room**. Choose a date, duration and attendance.
   Use LC-214 for a whiteboard or LC-216 for a whiteboard and projector.
2. Select a time, enter a purpose and confirm. The confirmation link opens the
   matching record in **My reservations**. The full list shows each booking's
   date, time and status. Cancel the future booking and find it under **History**.
3. As Dr. Nadia Hassan (`chronos.advisor@guc.edu.eg`), open **Room booking →
   Request a hall**. Select a time for LC-301, then choose **Course planning
   workshop** under **Attach an event (optional)** and submit. Open **Events**
   from any Room booking tab to see the pending request in the right-hand drawer.
4. As Dr. Karim Mostafa (`chronos.coordinator@guc.edu.eg`), approve the request
   from **Manage rooms → Hall requests**. Return to Nadia's profile and use
   **My hall requests → View reservation** to open the confirmed booking. The
   event in the drawer now shows the confirmed hall and time.

The booking forms show hours in Cairo. LC-214 seats 8, LC-216 seats 18 and LC-301
seats 60. The three rooms use the 08:00–21:00 booking window. See the
[room workflows](room-reservation-workflows.md) for closure, discovery and conflict recovery.

## 3. Confirm a smart schedule swap

Use **Swaps** in each participant's browser profile. Preview the resulting
timetable and confirm on each account. Chronos applies the exchange once all
participants confirm.

| Match    | Participant     | Login                                              | Move        |
| -------- | --------------- | -------------------------------------------------- | ----------- |
| Direct   | Omar Ahmed      | `chronos.normal-student@student.guc.edu.eg`        | Group 1 → 2 |
| Direct   | Mina Youssef    | `chronos.normal-student-2@student.guc.edu.eg`      | Group 2 → 1 |
| Circular | Layla Farouk    | `chronos.marketplace-student-a@student.guc.edu.eg` | Group 1 → 2 |
| Circular | Youssef Mansour | `chronos.marketplace-student-b@student.guc.edu.eg` | Group 2 → 3 |
| Circular | Nour El-Din     | `chronos.marketplace-student-c@student.guc.edu.eg` | Group 3 → 1 |

For the compatibility check, sign in as Hana Adel
(`chronos.normal-student-3@student.guc.edu.eg`). Her Group 2 → 1 request
uses a DMET course set, so it stays outside Omar's compatible exchange.

## 4. Build an advising timetable

As Dr. Dalia Mounir (`chronos.builder-advisor@guc.edu.eg`), open Mariam
Fadel's advising timetable from **Advisees**. Choose **Build timetable**,
preview the recommended groups and apply them to the private draft. Mark it
ready for student review, then check the student view as
`chronos.builder-mariam@student.guc.edu.eg`. Adel Fawzy
(`chronos.builder-coordinator@guc.edu.eg`) can run the staff flow as well.

## 5. Review Academic insights

Sign in as Dr. Sherif Mansour (`chronos.insights-advisor-a@guc.edu.eg`) and
open **Academic insights**. Read the automatically loaded AI summary, expand
a flagged group, and select a student to inspect the recommendation context.
Repeat as Dr. Laila Abdelrahman (`chronos.insights-advisor-b@guc.edu.eg`) to
compare a different Advisor scope. The [cohort roster](account-reference.md#academic-insights)
identifies the cases for probation, recovery, failed courses and incomplete
history.

## Optional finance summary

As Dr. Karim Mostafa (`chronos.coordinator@guc.edu.eg`), open the extra-hours
finance summary. Filter or export paid, deferred and reversed records. Use
Mohamed Salah (`chronos.advising-student@student.guc.edu.eg`) for the wallet,
receipts and deferral. Yara Hassan
(`chronos.advising-student-12@student.guc.edu.eg`) starts with EGP 250, one
failed EGP 600 gateway attempt and a separate cancelled attempt ready to retry.

## Reset the local data

Stop the app and run `pnpm demo:delete` followed by `pnpm demo:init` against
the same disposable database. Cleanup removes initialized records and local
booking, event and chat activity belonging to the seeded accounts. It preserves
unrelated accounts and records, including room inventory still in use by them.
Google Calendar events and Stripe sandbox activity live with their providers.
