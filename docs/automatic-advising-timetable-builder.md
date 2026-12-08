# Automatic advising timetable builder

Sprint 3 extra feature for Advisors and Coordinators working on an open advising
draft. Start with courses already selected, preview a complete week, apply the
recommended teaching groups, and release the validated draft through the
existing student-review action.

The builder uses published groups with all required weekly meetings. Existing
groups stay in place wherever feasible. Among equally disruptive options,
Chronos compares saved student preferences in priority order. The preview lists
the proposed sessions, existing sessions that would move, and preference
outcomes. Timetable clashes, prerequisites, mandatory courses, credit limits and
capacity remain blocking rules. A limited search distinguishes an unconfirmed
result from a proven blocker.

The preview leaves the schedule and seats untouched. Apply rechecks the term,
draft and offering revisions, academic requirements, complete groups and
capacity. Seat releases, new reservations and the validated draft revision
commit in one transaction. Student access begins when staff release the draft.
Staff preview and confirm the builder result in the advising editor.

Relevant workbook rules include REQ-57–58 and REQ-75–80. See the
[workbook](../.agent/requirements/requirements.md) and
[schedule visibility rules](schedules.md).

## Seed or reset the demo

In `apps/api/.env`, uncomment `SEED_USER_PASSWORD=` from
[`apps/api/.env.example`](../apps/api/.env.example) and set your demo password.
Use that one password for every demo account, including the builder accounts.
If you previously exported `SEED_USER_PASSWORD` in the terminal, clear that
override so the commands use the file. Use a local MongoDB replica set and the
same `MONGODB_URI` for seeding and for the running app. See
[installation](../README.md#installation).

```powershell
Remove-Item Env:SEED_USER_PASSWORD -ErrorAction SilentlyContinue
pnpm demo:delete
pnpm demo:init
pnpm dev
```

Run these commands from the repository root. `pnpm demo:delete` resets the
tagged demo records for the whole app. Use a separate rehearsal database if
you need to keep other demo progress. `pnpm demo:init` includes the builder
fixtures alongside the existing demo data and prints Mariam’s timetable link.
Running init by itself preserves existing demo passwords and progress. Use
delete and init together when upgrading the older fixtures, after changing
the password, or before repeating the presentation.

For password sign-in and the timetable demo, you can start only MongoDB with
`docker compose up -d mongo mongo-init` and wait with
`docker compose wait mongo-init`.

Open `http://localhost:5173`. The API trusts this local web origin for sign-in.
If the port is already in use, reuse the running Chronos session or stop the
previous `pnpm dev` with Ctrl+C before starting it again.

## Use two logins at the same time

Use a regular browser window for either staff account and an incognito or private
window in the **same browser** for the student. Two browsers or two browser
profiles also work. Two ordinary tabs in one profile share the login, as do
tabs belonging to the same private session. Keep both windows at the same
Chronos address. If several quick sign-ins trigger **Too many requests**,
wait about 10 seconds before signing into the next account.

After release in the staff window, refresh **Timetable** in the student
window to fetch the released revision. Applying the builder makes a private
draft. **Mark Ready for Student Review** is the action that exposes it to the
student. For the separate stale-preview check, use Dalia and Adel in the two
windows.

## Demo accounts

| Person                    | Login                                       | Role                                                         |
| ------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Dr. Dalia Mounir          | `chronos.builder-advisor@guc.edu.eg`        | Mariam’s assigned Advisor                                    |
| Adel Fawzy                | `chronos.builder-coordinator@guc.edu.eg`    | Coordinator with the same builder, draft and release actions |
| Mariam Fadel (`64-80101`) | `chronos.builder-mariam@student.guc.edu.eg` | Advising student used in every scenario                      |

Mariam is in CS semester 5 with good academic standing. Her Spring term
uses published groups with capacity two per meeting. She has a saved
Thursday-off preference.

| Course                              | Published meetings in Cairo time                                                                                 | Starting draft                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| CSEN 531 · Computer Networks        | Sunday lecture 08:30–10:30. Tutorials Tuesday 10:00–12:00, Wednesday 12:00–14:00 (group 2), Thursday 12:00–14:00 | Lecture and Wednesday tutorial already selected |
| CSEN 532 · Database Systems         | Sunday lecture 10:30–12:30. Tuesday lab 10:00–12:00                                                              | Course selected                                 |
| CSEN 533 · Algorithms               | Monday lecture 10:00–12:00. Wednesday tutorial 14:00–16:00                                                       | Course selected                                 |
| CSEN 534 · Software Engineering Lab | Tuesday lab 10:00–12:00 (group 1)                                                                                | Add for the blocking clash                      |
| CSEN 535 · Systems Programming Lab  | Tuesday lab 10:00–12:00 (group 1) or Monday lab 12:00–14:00 (group 2)                                            | Add for the alternate group                     |
| CSEN 536 · Distributed Systems Lab  | Tuesday 10:00–12:00 (group 1), Thursday 12:00–14:00 (group 2), or Monday 12:00–14:00 (group 3)                   | Add to compare two valid alternatives           |

## Four scenarios in one draft

Sign in as Dalia or Adel and open **Timetable**. Find Mariam by name or by
`64-80101`. Keep her own **Timetable** open in the student window.

1. **No clash.** Under **View course slots**, click **Build timetable**.
   Verify six meetings, the existing Wednesday Networks tutorial, and
   **Thursday off** marked as met. Close the preview. The draft still
   contains its original selected groups.
2. **No valid group.** From the eligible courses, select
   **CSEN 534 Software Engineering Lab** and click **Add course**. Build the
   timetable again. Chronos names **CSEN 534 Software Engineering Lab (lab)**
   and **CSEN 532 Database Systems (lab)** as the clash pair. The preview
   offers no Apply action. Close it and remove CSEN 534 from the draft.
3. **An alternate group fits.** Add **CSEN 535 Systems Programming Lab**.
   Group 1 overlaps the Tuesday Database lab. Build the timetable and check
   that it picks **Group 2, Monday 12:00–14:00**. The preview contains seven
   meetings and keeps the Tuesday Database lab and Thursday off. Close the
   preview and remove CSEN 535.
4. **Several alternate groups fit.** Add **CSEN 536 Distributed Systems Lab**.
   Group 1 overlaps the Tuesday Database lab. Groups 2 (Thursday) and 3
   (Monday) both fit. Build and confirm that Chronos picks **Group 3, Monday
   12:00–14:00** to honor **Thursday off**. Click **Apply timetable**.
   Mariam’s timetable is still awaiting release.
   Click **Mark Ready for Student Review**, then refresh Mariam’s timetable to
   see the released week.

## Before committing and merging

- Repeat the four scenarios from a fresh seed with either staff role. Check
  that the student has no builder control, and verify the other staff role
  can preview and apply while Mariam’s draft is open.
- To test a stale preview, use a fresh reset and open Mariam’s draft in
  side-by-side windows as Dalia and Adel. Generate a preview as Dalia, click
  **Save as draft** as Adel, then apply Dalia’s old preview. Chronos rejects
  it. Reload and build a fresh preview.
- Run delete and init again and verify the baseline draft is restored. If
  you used the older fixtures, the reset also removes the retired account
  and older builder term when they are still tagged and safe to remove.
- For interaction review, check 320 × 568, 390 × 844, 768 × 1024 and
  1440 × 900, intermediate widths and 200% zoom. Open the drawer with the
  keyboard, tab through it, close it, and repeat with reduced motion. The
  body should scroll inside the drawer, actions should stay reachable, and
  focus should return to **Build timetable** after closing.

Run the repository checks against a disposable replica set. Use the server URI
without a demo database name for test suites, which create their own databases.

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
pnpm check
```

## Presentation walkthrough

Start with a clean seed and keep the two windows signed in. Show all four
scenarios in order with the same staff account and Mariam throughout. In the
fourth case, select CSEN 536 in the **Chosen course** dropdown under
**View course slots**. Show the three published lab groups, point out the
Tuesday clash, and explain why Chronos picks Monday over Thursday. Release
the timetable and switch to Mariam’s window. The university gets an explainable group assignment using
the published teaching schedule, and staff control when the student sees it.
