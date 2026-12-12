# Room locations and automated reservation permissions

This report records the staged location and permissions rollout. For today's
booking and history controls, follow the [room workflows](room-reservation-workflows.md).

This records the approved follow-on work to
[room reservations](room-reservations.md), separate from workbook requirements.
Implement one step (or Step 5 substep) per prompt, with checks and an actual
changed-file/database report. Existing reservation improvements remain delivered;
the stages below are new work and are not collectively ready yet.

## Approved behavior

- `C1.101` means building C, section 1, floor 1, room 01. Group annotations such
  as `(G2)` belong in group fields, not physical location names.
- Prepare names, lecture halls and existing lesson relocation in demo generation
  and a database migration. Do not strip suffixes or relocate lessons at request time.
- Preserve lesson IDs, groups, enrollment, days/times and schedule references.
  Apply existing-record name cleanup and conflict-free reassignment together.
- Provision fictional H1, H2, H3… halls in the demo database, deriving sufficient
  inventory/capacities from demo lectures. Do not invent verified university data.
- Staff inspect calculated availability and choose all free time or selected
  weekly hours, using physical opening hours. Collect missing metadata once;
  remove the separate review-and-enable UI action when this workflow ships.
- Staff may open halls for eligible requests. Advisors can request halls, subject
  to administrator/coordinator approval. Normal/advising students cannot do so.
  Future club eligibility and advisor events are not implemented in these stages.
- Pending hall requests do not hold the location. Existing limits apply, with
  future pending requests counting toward the organizer's booking-count limit.
  Approval revalidates availability and eligibility transactionally. Rejection
  requires a reason; withdrawal and derived expiration preserve history.
- Ordinary-room bookings retain instant confirmation. Confirmed hall bookings
  will share existing conflict, cancellation, closure and notification protection.

| Stage | Deliverable                                                            | State                           |
| ----- | ---------------------------------------------------------------------- | ------------------------------- |
| 1     | Clean demo generation and read-only existing-data naming preview       | Implemented; verification below |
| 2     | Database-provisioned fictional lecture halls and location type         | Implemented; verification below |
| 3     | Atomic demo cleanup, hall assignment and conflict-free relocation      | Implemented; verification below |
| 4     | Calculated availability and repeating reservation permissions          | Implemented; verification below |
| 5A    | Hall eligibility, approval/rejection/withdrawal/expiration and notices | Implemented; verification below |
| 5B    | Availability inspector, advisor hall requests and staff decisions      | Implemented; verification below |
| 6     | Combined verification, fictional workflows and delivery documentation  | Delivered; manual limits below  |

For every implementation prompt, report each actual file with one sentence
explaining its purpose, followed by a database paragraph distinguishing code-only
changes, preview reads and actual database writes. Include commands/results,
unrun checks, limitations and protected-file integrity. Follow `AGENTS.md` and
`.agent/`; protect existing tests/fixtures/helpers and root README. Do not create
branches, commit or push without explicit authorization.

## Step 1 — Demo room names and preparation preview

The demo offering generator now reuses each base slot's physical room name for
Groups 2 and 3. It no longer generates `(G2)` or `(G3)` room annotations. Group
numbers, slot IDs, day offsets, times, component/session structure and capacities
remain intact. This change affects newly generated or backfilled demo slots;
it does not rewrite existing stored slots. Do not use demo reinitialization as a
substitute for the future Step 3 migration.

The new offline preview reads teaching labels through the offerings domain's
public read service and catalogue/reference records through the rooms domain.
Its demo-only cleanup helper removes terminal numeric annotations, including
case/spacing variants, while retaining embedded or unrelated parentheses such as
`Room (Gym)` and `Room (G2) annex`. It is not imported by runtime discovery,
availability, booking or conflict normalization.

The report contains:

- Proposed label changes only for offerings tagged `chronos-auth-demo-v1`, with
  offering revision, slot ID, group and unchanged day/time context.
- Relevant catalogue codes/aliases and proposed cleaned values. Catalogue records
  have no demo ownership marker, so **every candidate requires ownership review**;
  a matching label alone does not authorize a merge or rewrite.
- Possible duplicate catalogue claims after cleanup, plus reservation/block
  reference counts. It does not expose organizers, booking purposes or block reasons.
- Suffixed non-demo teaching labels left untouched, malformed empty names and
  explicit outstanding migration validation.

This is a **preparatory report, not an executable migration**. It has
`mode: "preview-only"` and `applyAvailable: false`. It does not resolve teaching,
cross-term, capacity, facility or reservation conflicts. Steps 2–3 must establish
the inventory, validate stale revisions and reconcile ownership/history before
any cleanup is applied. Existing database suffixes therefore remain visible
until Step 3 ships and is applied.

## Run the read-only preview

From the repository root:

```powershell
pnpm exec tsx scripts/preview-demo-room-names.ts
```

The command uses an explicit `MONGODB_URI`, or the existing `apps/api/.env`
configuration. It refuses production mode and accepts no arguments; there is no
`--apply` option. It disables automatic collection/index creation and does not
initialize models, seed data, create a server or write database records. The
reported database name identifies the target; credentials are not printed.
Prefer a read-only MongoDB account when running an audit independently.

The root launcher delegates to the API workspace so its installed Mongoose
dependency resolves correctly. No new dependency or package script was added.

## Files actually added or changed

| File                                                               | Why it changed                                                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/api/src/domains/offerings/demo-offerings.ts`                 | Removes generated Group 2/3 room suffixes while retaining their separate group and lesson identifiers.                                     |
| `apps/api/src/domains/offerings/room-labels.ts`                    | Adds a read-only public naming-audit projection so rooms code does not access private offering models.                                     |
| `apps/api/src/infrastructure/demo-room-labels.ts`                  | Provides demo-only terminal group-annotation cleanup for offline preparation.                                                              |
| `apps/api/src/domains/rooms/demo-room-preview.ts`                  | Builds the read-only proposed-change, catalogue-claim and reference-count report without applying changes.                                 |
| `apps/api/scripts/preview-demo-room-names.ts`                      | Connects to the intended database with automatic writes disabled and prints the preview JSON.                                              |
| `scripts/preview-demo-room-names.ts`                               | Provides the repository-root launcher using API-workspace dependency resolution.                                                           |
| `apps/api/src/domains/offerings/demo-room-naming.test.ts`          | Adds generator identity/group assertions and ten cleanup/false-match/idempotence cases.                                                    |
| `apps/api/src/domains/rooms/demo-room-preview.integration.test.ts` | Adds three isolated replica-set cases for ownership/duplicates/references, no-write commands, privacy, malformed labels and repeatability. |
| `docs/room-location-automation.md`                                 | Records the approved stages, preview usage, actual changes, database effect and verification.                                              |
| `docs/room-reservations.md`                                        | Links this separate in-progress follow-on without relabelling the delivered reservation feature.                                           |

## Database effect

**No records in the configured project database were added, updated, merged or
deleted.** The preview ran successfully against `chronos` and scanned 9 tagged
demo offerings. It reported 34 proposed slot-label changes and 2 catalogue
candidates requiring reconciliation, with 0 duplicate catalogue claims and 0
suffixed non-demo teaching labels. Examples include `C2.101 (G2)` → `C2.101` for
lecture/tutorial slots and `Lab 3 (G2)` → `Lab 3`. These are proposed changes only.
The demo provisioning command was not run. Existing labels, teaching assignments,
catalogue records, bookings, closures and histories remain as stored. Test data
was created only inside disposable replica-set databases and removed afterward.

## Verification

Starting point: clean working tree at `093b029`. A path/SHA-256 manifest recorded
330 existing test-related files before editing. New tests are separate files;
the final integrity comparison and full-check result are recorded below.

- Focused API Vitest run for the two new files: **14 passed** in two files.
  Generator checks retain all nine lesson slots across three groups. The preview
  integration test monitors MongoDB commands and compares records before/after;
  no insert, update, delete, collection/index creation or drop command is issued
  by the preview.
- `pnpm typecheck`: passed initial generation and API/web/script checks.
- `pnpm exec tsx scripts/preview-demo-room-names.ts`: exit 0 against configured
  `chronos`, with the counts above. An initial launcher dependency-resolution
  failure was corrected by delegating from the root to the API workspace.
- `pnpm exec tsx scripts/preview-demo-room-names.ts --apply`: expected exit 1,
  rejecting unsupported arguments before configuration loading or connection.
- Initial `pnpm check` stopped on formatting in the preview service. It was
  formatted and its focused formatting check passed before the final full run.
- Final `pnpm check`: exit 0. Formatting, lint, API generation, API/web/script
  type checking, regression suites and both builds passed. API: **2,019 passed**
  in 167 files, with 380 existing environment-gated tests skipped in 60 files.
  Web: **652 passed** in 89 files. Total: **2,671 passed**. All 14 new tests ran.
- Tests used the installed MongoDB 8.2 binary with runtime downloads disabled;
  the memory-server default-version notice was non-fatal. `MONGODB_TEST_URI` was
  unset for the full check. Existing localhost:3000 diagnostics were non-fatal.
- Additional unchanged demo suites ran with `MONGODB_TEST_URI` pointing at a
  separate disposable replica set: **30 passed in two files**, exit 0. An ignored
  local runner (`pnpm exec tsx .temp/run-demo-naming-regressions.mts`) started the
  replica set, invoked Vitest for `src/infrastructure/demo-system.integration.test.ts`
  and `src/infrastructure/demo-scenarios.integration.test.ts` with one worker and
  a 60-second hook timeout, then stopped it. This exercised full demo generation
  and existing scenario acceptance without modifying their tests or fixtures.
  Thirty of the full check's 380 gated skips were therefore covered separately;
  the remaining 350 gated tests were not run. A temporary runner module-format
  error was corrected before this successful run; no tracked source needed changing.
- All **330 baseline test-related files remain unchanged**. Root README remains
  unchanged. API artifacts were generated normally and not hand-edited; there
  were no public contract changes, new dependencies, branches, commits or pushes.
- Documentation formatting/local links and `git diff --check`: passed. Final
  documentation-only report edits followed the successful implementation checks.

No UI or public API contract changed, so browser/device review is not new evidence
for this step. Hall inventory, database cleanup/relocation, automated weekly
permissions and hall approval workflows remain unimplemented stages above.

## Step 2 — Provision demo lecture halls

Demo provisioning now creates database-backed lecture-hall inventory after the
demo teaching/schedule fixtures exist. A focused command can provision the halls
without rerunning demo accounts, teaching or schedules. Existing lesson locations,
suffixes and assignments remain unchanged until Step 3.

The room model has `locationType: room|lecture-hall` (default room) and an internal
seed tag. Staff catalogue/detail responses expose an optional, additive
`locationType`; ordinary legacy records are reported as room without a database
backfill. New hall records have numeric H codes, a fictional building label,
derived capacity and physical weekly opening hours, empty facilities, demo
ownership, and `bookable: false`/no review timestamp. No new reservation-permission
or approval fields are added in this stage.

### Sizing and preservation rules

- Read only tagged demo lecture slots through the offerings domain's public
  requirement query. Tutorials/labs do not inflate hall demand. Required capacity
  is the larger of recorded maximum capacity and assigned student count.
- Sort requirements deterministically and use the lowest-numbered suitable owned
  active hall without overlapping weekly lecture assignments. Adjacent intervals
  may share a hall. New hall capacity is the largest assigned requirement;
  fictional opening hours span its planned lecture periods on each weekday.
- Conservatively treat all tagged terms as overlapping for sizing. This produces
  sufficient inventory, not a claim of minimum hall count or actual future assignment.
  Real term-date, booking and closure validation remains in Step 3.
- Reserve codes claimed by any existing code or alias, including archived and
  unrelated records. Reuse only explicitly owned active lecture halls with enough
  capacity and appropriate hours. Never resize, reactivate, rename or rewrite an
  existing hall or room to make it fit; add another fictional hall if necessary.
- Apply only new inventory inserts under the existing catalogue mutation lock and
  transaction. Concurrent provisioning cannot duplicate stock; an insertion failure
  rolls everything back. A repeated run with the same data inserts nothing.
- Hall inventory is retained when demo accounts/academic fixtures are deleted,
  just like the physical room catalogue. Step 2 does not add destructive room cleanup.

### Closed booking boundary

Halls are excluded from personal availability and rejected by personal creation
for normal students, advising students and advisors in this interim stage—even
if legacy instant-booking flags were manually set. The old review endpoint cannot
enable a lecture hall. Ordinary room behavior is unchanged. Advisor requests and
staff approval will be introduced in Step 5A; these guards will then be extended
to that explicit workflow. Existing staff catalogue UI remains unchanged and can
show the legacy Needs review status; its ordinary-room review action cannot enable
a hall. Hall-specific management controls arrive in Step 5B.

### Commands

```powershell
# Read-only sizing preview; no collection/index initialization or mutation lock write.
pnpm exec tsx scripts/provision-demo-lecture-halls.ts

# Add only the required fictional hall records to the configured demo database.
pnpm exec tsx scripts/provision-demo-lecture-halls.ts --apply
```

The launcher reads the explicit/configured `MONGODB_URI`, reports the target
database name, rejects other arguments and refuses production mode. The normal
demo create workflow also invokes provisioning; do not use full demo reinitialization
as a location migration. Run the focused command to preserve existing records.
The `plannedLocations` report is sizing evidence only: `sizingOnly: true` and
`assignmentsApplied: false` apply to preview and provision output.

### Files actually added or changed in Step 2

| File                                                                | Why it changed                                                                                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/api/src/domains/rooms/model.ts`                               | Adds location type and internal seed ownership while defaulting ordinary room records compatibly.                                    |
| `apps/api/src/domains/rooms/contract.ts`                            | Adds optional location type to staff room response contracts.                                                                        |
| `apps/api/src/domains/rooms/service.ts`                             | Exposes the type with a legacy fallback and prevents hall activation through instant-booking review.                                 |
| `apps/api/src/domains/rooms/availability-service.ts`                | Excludes lecture halls from personal availability pending their approval workflow.                                                   |
| `apps/api/src/domains/rooms/reservation-service.ts`                 | Rejects direct personal hall booking while preserving ordinary-room rules.                                                           |
| `apps/api/src/domains/offerings/demo-lecture-requirements.ts`       | Provides a public, session-aware read of tagged lecture capacity/time requirements without exposing private offering models.         |
| `apps/api/src/domains/rooms/demo-hall-plan.ts`                      | Computes deterministic, collision-safe inventory sizing without changing its inputs.                                                 |
| `apps/api/src/domains/rooms/demo-lecture-halls.ts`                  | Previews inventory and transactionally inserts only new owned, closed halls.                                                         |
| `apps/api/src/infrastructure/demo-system.ts`                        | Integrates hall inventory provisioning after the existing demo-create workflow.                                                      |
| `apps/api/scripts/provision-demo-lecture-halls.ts`                  | Adds explicit preview/apply operation using the configured database and API workspace dependencies.                                  |
| `scripts/provision-demo-lecture-halls.ts`                           | Supplies the repository-root launcher.                                                                                               |
| `apps/api/src/domains/rooms/demo-hall-plan.test.ts`                 | Adds seven planner cases for overlap, adjacency, capacity, claimed names, preservation, ordering and invalid inputs.                 |
| `apps/api/src/domains/rooms/demo-lecture-halls.integration.test.ts` | Adds nine replica-set cases covering read-only preview, closed stock, reruns, concurrency, rollback, role guards and legacy records. |
| `docs/room-location-automation.md`                                  | Records Step 2's behavior, actual changes, database effect and verification.                                                         |
| `docs/room-reservations.md`                                         | Updates the link to describe hall inventory preparation and deferred assignment/approvals.                                           |

Step 1 changes were already present and uncommitted when Step 2 began. They were
preserved; the table above describes only the new Step 2 work. OpenAPI/client
artifacts are generated, ignored and never hand-edited. No new dependency was added.

### Database effect and verification

The read-only preview against `chronos` found 26 tagged demo lecture requirements.
The focused apply command then inserted exactly three fictional inventory records:
H1, H2 and H3, each with capacity 40, type `lecture-hall`, fictional building,
derived weekly opening hours, empty facilities, active status and booking disabled.
No lectures were assigned or relocated. Raw-record hash comparisons confirmed
both existing rooms, nine offerings, four reservations, zero blocks, 24 student
schedules, three standard schedule templates and 24 schedule workflows remained
unchanged. The catalogue coordination counter was also touched by the provisioning
transaction. A second apply succeeded with zero new halls; existing inventory was
preserved. Capacities and hours are fictional demo sizing data, not verified
university inventory. Existing group suffixes remain until Step 3's data migration.

Starting point: HEAD `093b029` with the completed Step 1 working tree present.
A new baseline includes all 332 pre-existing test-related files, including the two
untracked Step 1 tests. No existing test, fixture, helper or snapshot was edited.

- Focused hall planner/integration run: 16 passed in two files after correcting
  timestamps in the new raw legacy fixture and the new rollback spy's typing.
- API generation and project type checking were run; the final API type check
  passed after correcting that test typing. Web type checking passed.
- Preview CLI: exit 0 against configured `chronos`; no inventory was written by it.
- Focused apply, read-only integrity audit and repeated apply: all exited 0.
- `pnpm check`: exit 0, including formatting, lint, type checks, tests and builds;
  API 2,035 passed / 380 environment-gated skipped, web 652 passed.
- The unchanged demo-system and demo-scenarios integration suites ran separately
  against an isolated replica set: 30 passed in two files. These cover 30 of the
  380 gated skips; the remaining 350 were not run with their external prerequisites.
- Final SHA-256 comparison: all 332 baseline test-related files unchanged.
  `git diff --check` and documentation formatting/local-link checks passed.
  Root `README.md` was unchanged. No branch, commit or push was created.
- No UI changed in this step; browser, responsive and accessibility review was
  not performed. Hall management and approval interfaces remain deferred.

## Step 3 — Apply conflict-free demo location changes

The offline migration removes group annotations from tagged demo teaching labels,
assigns their lectures to database-backed halls and relocates tutorials/labs when
canonical physical-room occupancy or recorded metadata requires it. Runtime room
discovery, matching and booking do not strip suffixes or move lessons. Demo creation
now uses this same validated migration after teaching fixtures exist and before
schedules and immutable requests/matches are created.

### Safety and preservation

- Read-only preview returns every proposed slot change, new fictional location,
  catalogue correction, blocker and a SHA-256 fingerprint of teaching, terms,
  inventory, confirmed bookings, active blocks and explicit catalogue-review IDs.
  Preview does not initialize collections/indexes or acquire mutation locks.
- Apply requires that fingerprint, checks it before writing and again inside the
  transaction, and refuses production mode. The catalogue lock precedes sorted
  term locks. The term-lock operation intentionally avoids seat reconciliation.
  Inventory, catalogue aliases, offering writes and current assignment revision
  pointers commit together; a later failure rolls them all back. Coordination
  records may be initialized before the business-data transaction.
- All tagged demo lessons, including drafts, participate in the placement plan.
  Published non-demo teaching is fixed occupancy and is never rewritten. Aliases
  and group-suffixed labels identify physical locations for this offline analysis.
  Term teaching-start instants are inclusive; recurrences use `Africa/Cairo`,
  including daylight-saving gaps/repeats and overlapping terms. Adjacent intervals
  are permitted. Confirmed bookings and active closures, including recorded past
  occurrences, are preserved and excluded from placements.
  A bounded cache reuses immutable Cairo date timelines between plans; it does
  not cache database occupancy or skip transaction-time revalidation.
- Keep existing suitable locations first, then deterministically choose compatible
  existing demo teaching locations/halls. Preserve known facilities, recorded
  capacity and opening hours. Uncatalogued alternatives are restricted to the same
  teaching component and require sufficient capacity in the demo teaching data;
  those labels are not verified university inventory. If no candidate fits, add
  closed fictional stock (`Hn`, `Demo Cn.101` or `Demo Lab n`) with capacity derived
  from the lesson, source-room facilities and its required weekly hours. Existing
  staff metadata is never enlarged, reset or overwritten to force a fit. This is
  a deterministic sufficient allocation, not an optimal minimum-inventory solver.
- A catalogue suffix correction requires an owned demo record or explicit
  `--catalogue-room ID` ownership review. Duplicate canonical claims block apply;
  the migration never merges/deletes records or changes booking/block room IDs.
  Unrelated catalogue rows are preserved. Historical room-code snapshots remain
  as originally recorded, so an old cancelled booking or request may retain its
  original display label.
- Preserve offering/slot IDs, group/session structure, instructors, days/times,
  capacities and enrolled counts. Increment each changed offering revision once;
  advance only matching current schedule/template offering-revision pointers in
  the same transaction. Schedule IDs, revisions, assignments' slot IDs, validation
  evidence and workflow history remain intact. Already-stale references are not
  silently refreshed. Immutable request/match snapshots remain historical and
  existing staleness rules still apply when those workflows are used.
- Reruns prefer already assigned suitable locations and have no business writes
  once the data is compatible. They still acquire the coordination locks. New
  location inventory is retained by demo deletion, like the existing room catalogue.

### Commands and recovery

```powershell
# Read-only, using the explicit/configured demo MONGODB_URI.
pnpm exec tsx scripts/migrate-demo-locations.ts

# Apply exactly the previewed input; substitute its fingerprint.
pnpm exec tsx scripts/migrate-demo-locations.ts --apply <fingerprint>

# Only after checking ownership of a reported catalogue candidate:
pnpm exec tsx scripts/migrate-demo-locations.ts --catalogue-room <room-id>
pnpm exec tsx scripts/migrate-demo-locations.ts --catalogue-room <room-id> --apply <fingerprint>
```

Keep the same reviewed IDs between preview/apply. A stale fingerprint requires a
fresh preview; do not bypass it. Resolve duplicate ownership manually while
retaining booking/history references, then preview again. Missing or invalid term
dates fail safely. Do not use full demo reinitialization as a migration: the focused
command preserves existing users, histories, requests and financial records.

### Files actually added or changed in Step 3

| File                                                                     | Why it changed                                                                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/offerings/demo-location-records.ts`                | Exposes session-aware migration reads and conditional location-only offering writes behind their domain boundary.    |
| `apps/api/src/domains/terms/demo-location-records.ts`                    | Supplies a read-only teaching-date projection for the migration.                                                     |
| `apps/api/src/domains/schedules/demo-location-references.ts`             | Advances matching assignment offering revisions while preserving schedule identity and academic evidence.            |
| `apps/api/src/domains/offerings/mutation.ts`                             | Adds a compatible term lock that does not reconcile or alter enrollment.                                             |
| `apps/api/src/domains/rooms/demo-location-plan.ts`                       | Plans canonical names and sufficient conflict-free placements against teaching, bookings, closures and metadata.     |
| `apps/api/src/domains/rooms/demo-location-migration.ts`                  | Checks preview fingerprints and applies inventory, aliases, teaching and reference changes atomically.               |
| `apps/api/src/infrastructure/demo-system.ts`                             | Applies the validated location preparation to newly generated demo data.                                             |
| `apps/api/scripts/migrate-demo-locations.ts`                             | Adds explicit preview/apply and catalogue-ownership-review CLI arguments with a production guard.                    |
| `scripts/migrate-demo-locations.ts`                                      | Provides the root launcher using API-workspace dependencies.                                                         |
| `apps/api/src/domains/rooms/demo-location-migration.integration.test.ts` | Adds isolated replica-set coverage for preservation, conflicts, dates, ownership, concurrency, retries and rollback. |
| `docs/room-location-automation.md`                                       | Records this migration's rules, commands, changed files, database effect and verification.                           |
| `docs/room-reservations.md`                                              | Updates the feature reference to include the location migration stage.                                               |

### Database effect and verification

The final configured `chronos` preview and apply inspected nine tagged demo
offerings and 56 lessons, then applied **46 slot-location changes**: 26 lectures,
16 tutorials and four labs. All 26 lectures now use halls. Exactly two fictional
catalogue records were inserted: **H4** (Sunday 09:00–11:00) and **Demo C3.101**
(Monday 09:00–11:00), each with 40 seats, a projector, demo ownership and booking
disabled. These derived details are fictional, not verified university inventory.
Existing H1–H3 and both ordinary catalogue rooms were untouched. The name-claim
safeguard retained the existing uncatalogued Demo C2.101 teaching label instead
of creating a catalogue record under that name; an earlier preparatory preview
had proposed three records/47 changes before this safeguard was added. No
existing catalogue suffix correction or ownership override was needed.

Examples: a lecture at `C2.101 (G2)` now uses `H1`; a tutorial at
`C5.101 (G3)` now uses `C5.101`; the historical Tuesday tutorial at
`Demo C1.101` now uses `Demo C3.101`, preserving its projector requirement
without increasing the existing room's six-seat capacity. The migration also
avoids the one-seat C1.101 catalogue record when the teaching group needs more
capacity. All nine changed offering revisions advanced once. Exactly 139 matching
offering-revision pointers advanced across 22 student schedules and three standard
templates; no other schedule fields changed except their normal update timestamps.
Lesson IDs, groups, times, capacities and enrolled counts were unchanged.

Before/after integrity comparison found all **38 unaffected collections** unchanged,
including accounts, academic terms, requests/matches, financial records,
notifications, workflow histories, reservations and closures. Existing room IDs,
metadata and historical display snapshots were preserved. A separate read-only
occurrence audit checked **855 published teaching occurrences**, finding **zero
physical teaching conflicts, zero booking conflicts and zero closure conflicts**.
No terminal group suffix remains in tagged demo teaching slots. A fresh preview
reported zero changes/new locations/catalogue corrections; repeated apply reported
zero offering/reference updates and a second audit confirmed zero changed business
collections. Catalogue/term coordination counters were the only repeat writes.

Step 3 began with the completed, uncommitted Steps 1–2 working tree at HEAD
`093b029`. A separate SHA-256 baseline records all 334 pre-existing test-related
files, including tests added in those steps. No public API contract or UI changes
are introduced by Step 3; hall permissions and approvals remain later stages.

- `pnpm --filter @chronos/api exec tsc --noEmit -p tsconfig.json`: final exit 0.
  The initial run found a union-of-model overload in the new schedule helper;
  explicit sequential model calls corrected the production implementation.
- Focused `vitest run src/domains/rooms/demo-location-migration.integration.test.ts
--maxWorkers=1`: final exit 0, **18 passed**. Covers read-only commands,
  identity/enrollment/reference preservation, physical aliases, adjacency,
  overlapping/disjoint terms, Cairo DST and teaching dates, bookings/closures,
  ownership/duplicates, stale inputs, rollback, concurrent applies, reruns,
  facilities/capacity and uncatalogued name claims.
- `pnpm check`: both runs exited 0. The follow-up full run passed formatting,
  lint, API generation, types, tests and builds: API **2,052 passed / 380 gated
  skipped** in 170 passed/60 skipped files; web **652 passed** in 89 files.
  The final focused 18-case run additionally covers the last name-claim safeguard.
- `pnpm exec tsx .temp/run-demo-naming-regressions.mts`: final exit 0,
  **30 passed** in the two unchanged demo suites against an isolated replica set.
  The initial run passed 28 but hit two existing 20-second timeouts. Bounded Cairo
  timeline reuse corrected the initialization overhead, and the production seed
  order was corrected to prepare locations before snapshot creation. No tests or
  timeout settings were changed. Thirty of the full check's 380 gated skips were
  covered separately; the other **350 gated tests were not run**.
- `pnpm exec tsx scripts/migrate-demo-locations.ts`: fresh preview exit 0;
  `--apply <fingerprint>` and fresh repeated apply both exited 0. The read-only
  before/after, occurrence and repeat-integrity audit commands all exited 0.
  Local audit helpers/logs reside in ignored temporary paths and are not source
  deliverables. Credentials and private booking purposes were not printed.
- Final protected-file SHA-256 comparison: **334 unchanged**. Documentation
  formatting/local links and `git diff --check` passed. Root README unchanged;
  no branch, commit or push. Existing Steps 1–2 changes were retained.
- Tests used installed MongoDB 8.2 with downloads disabled. Its default-version
  notice and existing web localhost proxy diagnostics were non-fatal. No UI was
  changed; browser, responsive, keyboard and reduced-motion checks were not run.

Step 3 is complete. The checks concern physical lesson locations and preservation
of existing schedules; they do not claim to repair pre-existing instructor or
academic scheduling issues. Availability permissions, removal of the review UI
and advisor hall approvals remain Steps 4–5. New halls remain closed to bookings.

## Step 4 — Calculated availability and repeating reservation permissions

Staff now open **Availability and permissions** from any active catalogue record,
including an already-enabled location. The dialog inspects a Cairo date against
physical opening hours, published teaching, confirmed reservations and active
closures. This calculation is advisory, independent of whether bookings are enabled,
and does not disclose organizers or booking purposes. It is not a stored weekly
snapshot: occupancy is recalculated on inspection and transactionally on booking.

Permissions are **closed**, **all free time**, or **selected weekly hours**.
Selected hours repeat in Africa/Cairo and must be non-overlapping, same-day intervals
contained in physical opening hours. Search and booking share the same permission
intersection. An administrator/coordinator saves permissions with a current revision
under the shared catalogue lock; stale concurrent writes fail. Physical metadata
remains separate. Metadata edits close permissions until staff reconfirm them.
Existing confirmed reservations are retained when permissions are narrowed or closed.
The existing booking rules, identity checks, occupancy locks and timetable protection
continue to apply. No opening-hours, capacity or academic-rule data is invented.

The separate review-only action is replaced by this combined inspector/editor.
Previously verified metadata starts confirmed; newly entered or edited metadata needs
confirmation in the same form. The existing review API remains backward compatible
as an all-free command for ordinary rooms. Existing records without new fields keep
their prior reviewed/bookable behavior until explicitly configured. Halls can have
permissions prepared, but student discovery still excludes them and direct booking
still rejects them; advisor hall requests and approval remain Step 5.

### Changed files

| File                                                                | Purpose                                                                                                             |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/model.ts`                               | Persists permission mode and repeating weekly intervals separately from physical opening hours.                     |
| `apps/api/src/domains/rooms/contract.ts`                            | Defines validated permission and inspector API contracts and declarations.                                          |
| `apps/api/src/domains/rooms/service.ts`                             | Validates and conditionally saves permissions under the catalogue transaction lock while supporting legacy records. |
| `apps/api/src/domains/rooms/reservation-hours.ts`                   | Shares the intersection of physical hours and permitted weekly hours.                                               |
| `apps/api/src/domains/rooms/availability-service.ts`                | Calculates staff physical free time and restricts ordinary search to permitted hours.                               |
| `apps/api/src/domains/rooms/availability-routes.ts`                 | Keeps the existing availability adapter dependent only on its discovery operation.                                  |
| `apps/api/src/domains/rooms/reservation-service.ts`                 | Enforces weekly permissions during transactional booking revalidation.                                              |
| `apps/api/src/domains/rooms/routes.ts`                              | Adds staff-only inspection and permission endpoints behind existing authentication and trusted-origin checks.       |
| `apps/api/src/domains/rooms/weekly-permissions.integration.test.ts` | Adds isolated permission validation, search, closure and concurrent-write coverage without changing existing tests. |
| `apps/web/src/shared/api/staff-rooms.ts`                            | Adds generated-contract-based inspector and permission API calls.                                                   |
| `apps/web/src/pages/rooms/RoomManagementPage.tsx`                   | Replaces the separate catalogue enable action with the combined availability/permission workflow.                   |
| `apps/web/src/pages/rooms/components/ReviewRoomDialog.tsx`          | Integrates physical availability, metadata confirmation and repeating permission controls.                          |
| `docs/room-location-automation.md`                                  | Records Step 4 behavior, compatibility, database effects and verification limits.                                   |

### Database effects and verification

This delivery changes application source only; no existing location,
permission, offering, user, reservation or history was migrated or changed. New
permission fields are optional for existing records and require no bulk backfill.
Only the isolated integration tests wrote disposable replica-set data; the visual
fixture supplied fictional API responses and made no database writes. API generation
regenerated ignored OpenAPI/client type artifacts from backend declarations.

- Focused API check: 20 passed across new weekly-permission, unchanged catalogue and
  unchanged availability integration suites, using disposable MongoDB replica sets.
- Existing staff workflow suite: 18 passed on focused rerun; full web suite: 655 passed.
  Earlier runs exposed success-copy compatibility and a transient existing editor
  timing failure; no existing tests, fixtures or test helpers were edited.
- In-app Chromium visual fixture: inspected selected weekly controls at 320 × 568,
  390 × 844, 768 × 1024 and 1440 × 900; narrow-width DOM measurement confirmed no
  page-level horizontal overflow. Tab navigation reached the metadata checkbox.
- Authenticated real-server end-to-end save, 200% zoom, reduced motion, complete
  keyboard/focus-restoration testing, all error states and intermediate-breakpoint
  sweeps remain unverified. No external design references were introduced.
- Root README, existing tests/fixtures/helpers, branches and commits are unchanged.

Final gate: `pnpm check` exited 0 after the AI catalogue classification fix:
formatting, lint, regenerated API contracts, type checks, API **2,067 passed /
387 MongoDB-gated skipped**, web **655 passed**, and both production builds.
The 387 gated tests were not run in this gate; the focused new permission suite
and existing catalogue/availability integration suites used their own disposable
replica sets. All **339** previously tracked test/fixture/helper paths and the
root README have no diff against the starting checkout. `git diff --check` passed.

## Step 5A — Hall eligibility and approval rules

This backend stage adds an advisor-only hall request lifecycle. Ordinary rooms
still confirm instantly; the instant-booking endpoint continues to reject halls.
Normal/advising students cannot submit or inspect hall requests. Active advisors
can submit and list their own requests, and withdraw their own future pending
requests. Administrators/coordinators can list the approval queue and approve or
reject a current future pending request. Rejection requires a nonblank reason.
The Step 5B screens and advisor hall discovery are deliberately still pending.

### Rules and atomic behavior

- Requests use the existing booking input, Cairo time boundaries, duration,
  advance-window, attendance, physical opening hours and selected weekly
  permissions. Published teaching, confirmed bookings and active closures are
  checked on submission and checked again on approval. Pending requests do not
  hold the room and do not cause personal-overlap or teaching conflicts.
- Future pending requests count alongside upcoming/ongoing confirmed bookings
  toward the organizer's existing booking-count limit, including when booking
  ordinary rooms. Approval excludes the request being converted from that count.
  Derived-expired, rejected and withdrawn requests do not consume future limits.
- Submission is idempotent by organizer/request key and canonical payload hash.
  Different payloads with the same key conflict. Decisions and withdrawals use
  current request revisions; equivalent terminal retries return the prior result
  without duplicating confirmations or notices. Opposing terminal actions fail.
- Approval checks the organizer's current active advisor role and advising
  membership and the approver's current active staff role inside the transaction.
  Public accounts helpers conditionally increment the existing eligibility version
  to serialize eligibility checks with concurrent account changes, without changing
  roles, membership or activity. No other domain accesses account persistence.
- The shared catalogue lock serializes hall decisions with bookings, closures,
  permission edits and timetable changes. The conditional request transition,
  confirmed reservation, eligibility coordination and durable in-app notices commit
  together. Two overlapping approvals cannot both succeed. Notification enqueue
  failure rolls the transition, confirmation and queued notices back together.
- Submission notifies active approval staff; decisions and withdrawal notify the
  organizer. Approval also emits the existing reservation-confirmed notice. No
  email or external message is sent. Notices have no action URL until Step 5B.
- A pending request becomes derived **expired** at its requested start instant.
  Reads expose that state and mutations reject it without rewriting the stored
  pending record, deleting history, or running a background expiration job. There
  is no separate expiration notification worker in this stage.
- Approved requests retain their decision history and linked reservation ID.
  Confirmed halls use existing owner/staff cancellation, closure cancellation,
  timetable protection and reservation notifications. Cancelling the reservation
  does not erase or rewrite the original request decision.

### API

All routes require authentication. Writes require a trusted origin. Schemas are
strict and never accept organizer or approver identity from the request body.

| Method and route                                     | Behavior                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `POST /api/rooms/hall-requests`                      | Active advisor submits an idempotent pending request.                                                    |
| `GET /api/rooms/hall-requests`                       | Advisors see only their own history; approval staff see the queue, with pagination and status filtering. |
| `POST /api/rooms/hall-requests/{requestId}/decision` | Active approval staff approve or reject using a current revision.                                        |
| `POST /api/rooms/hall-requests/{requestId}/withdraw` | The advisor owner withdraws a current future pending request.                                            |

The new endpoints are excluded from unreviewed chatbot execution. Backend Zod and
route declarations generate ignored OpenAPI/client type artifacts. No frontend
call sites or UI were changed in Step 5A; those integrations remain Step 5B.

### Files changed

| File                                                           | Purpose                                                                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `apps/api/src/domains/rooms/hall-request-model.ts`             | Stores request ownership, payload identity, decision history, revisions and confirmation links with query/idempotency indexes. |
| `apps/api/src/domains/rooms/hall-request-contract.ts`          | Defines hall lifecycle inputs, views, status filters and OpenAPI routes from backend schemas.                                  |
| `apps/api/src/domains/rooms/hall-request-service.ts`           | Implements eligibility, submission, approval, rejection, withdrawal, derived expiration and atomic notifications.              |
| `apps/api/src/domains/rooms/hall-request-routes.ts`            | Exposes authenticated hall endpoints with trusted-origin, role, schema and error handling.                                     |
| `apps/api/src/domains/rooms/reservation-service.ts`            | Shares transaction-time booking validation and counts future pending hall requests against ordinary booking limits.            |
| `apps/api/src/domains/accounts/identity-service.ts`            | Exposes transaction-safe advisor/staff eligibility claims and the active approval-notice recipient lookup.                     |
| `apps/api/src/domains/ai/tools/operation-catalog.ts`           | Keeps new hall workflows excluded from chatbot execution until explicitly reviewed.                                            |
| `apps/api/src/app.ts`                                          | Mounts hall routes before the generic staff room-catalogue router.                                                             |
| `apps/api/src/openapi.ts`                                      | Registers the hall request contracts for generation.                                                                           |
| `apps/api/src/domains/rooms/hall-requests.integration.test.ts` | Adds isolated lifecycle, eligibility, concurrency, limit, cancellation and notification-rollback coverage.                     |
| `apps/api/src/domains/rooms/hall-request-routes.test.ts`       | Adds authentication, student-role and trusted-origin rejection coverage before submission.                                     |
| `docs/room-location-automation.md`                             | Records Step 5A scope, changed files, database effects and verification.                                                       |

### Database effects and verification

No application-data migration, demo initialization or live hall decision was run.
Verification used fictional users and disposable MongoDB replica sets; those
instances were stopped after testing. No existing university/demo room, schedule,
user, request, booking or financial record was intentionally changed. On future
application use, requests live in the new `HallRequest` collection; approval adds
an ordinary confirmed reservation, records the request decision, and queues
notifications atomically. Eligibility and catalogue versions are coordination
writes. Existing records need no backfill. Expiration is read-derived.

The starting checkout was clean at HEAD `07d469f`. All 340 previously tracked
files matching test/fixture/helper paths and root README remain unchanged; both
new test files are additive. No branch, commit or push was created.

Focused checks passed: 46 tests across lifecycle and unchanged advisor booking,
reservation, closure-cancellation and AI catalogue suites; after adding the final
membership, late-notice rollback and cancellation cases, 15 tests passed across
hall HTTP authorization, hall lifecycle and unchanged advisor-booking suites.
Early new-test fixture failures (missing required policy audit fields, widened
TypeScript literals and student email domain) were corrected only in the new tests.
Existing tests were not changed to accommodate the implementation.

No UI changed, so no new browser/responsive/accessibility checks were performed.
Full database-backed CI coverage and the Step 5B screens remain separate from the
focused backend verification. Final project-gate results are recorded below.

Final `pnpm check`: exit 0. Formatting, lint, generated API contracts, type checks,
API **2,077 passed / 387 MongoDB-gated skipped** (175 passed / 62 skipped files),
web **655 passed** (90 files), and both production builds passed. The final new
hall tests use their own disposable replica set and did run; the 387 gated tests
were not run by this local gate. Final documentation formatting and
`git diff --check` passed. No browser checks were needed for this backend-only stage.

## Step 5B — Staff and advisor workflows

Advisors can open **Hall requests** from Reserve a room, see their request history,
filter by status, open **Request a hall**, search permitted hall availability by
Cairo date/duration/attendance/facilities, choose a start time and submit a purpose.
The existing search calendar, result controls and submission dialog are reused.
Submission explicitly says approval is required and the hall is not reserved.
Safe uncertain-result retries retain the same request key and payload.

Staff have a **Hall requests** sidebar destination with a pending-first approval
queue, readable organizer names/emails, purpose, attendance, Cairo time and status.
They can open the existing availability/permission inspector directly on the
requested Cairo date, then approve or reject in a confirmation dialog. Rejection
requires a reason. Advisors can confirm withdrawal of future pending requests.
Successful mutations refresh requests, availability, reservation and notification
caches. Conflicts, permission failures and missing requests retain an explanation
and a Reload request action; ambiguous errors allow retrying the unchanged action.

The original Rooms/Closures/Booking limits tabs and advisor room sidebar links
remain intact. New pages have route titles and role-aware navigation search links.
Pending requests are visibly distinguished from confirmed reservations; approved
requests link to the existing reservation workflows. Status filtering, pagination,
empty/error states, refresh controls, long-name wrapping and shared modal behavior
are retained. Expiration is also derived from the current clock before showing
pending actions. All eligibility and state changes remain enforced by Step 5A.

### API and compatibility

- `GET /api/rooms/hall-requests/availability` is advisor-only and reads permitted
  lecture halls using the same live occupancy calculation as ordinary rooms.
  Ordinary-room discovery continues to exclude halls. Staff inspect through their
  existing protected room endpoint; students cannot invoke hall discovery.
- The hall queue accepts a validated `requestId` filter for notice deep links.
  Ownership still scopes advisor queries, including direct links. Invalid and
  unavailable links offer a way back to all permitted requests.
- New requests snapshot organizer name/email. Existing requests with missing
  snapshots use the accounts domain's public identity lookup at read time, without
  rewriting stored history or displaying technical IDs as names.
- Future submitted notices link to the staff queue; decision/withdrawal notices
  link to the advisor's own request. Old notices are not rewritten. The added
  discovery endpoint remains excluded from unreviewed chatbot execution.
- Backend schemas/declarations generated the ignored OpenAPI and client types;
  no generated contracts were hand edited. No clubs, advisor events or instant
  hall bookings were introduced.

### Files changed

| File                                                            | Purpose                                                                                                                                 |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/domains/rooms/availability-service.ts`            | Reuses live permission/occupancy discovery for an explicitly selected hall inventory while preserving ordinary-room defaults.           |
| `apps/api/src/domains/rooms/hall-request-contract.ts`           | Declares hall discovery, request-target filtering and optional readable organizer fields.                                               |
| `apps/api/src/domains/rooms/hall-request-model.ts`              | Adds optional organizer snapshots for new requests without requiring a data backfill.                                                   |
| `apps/api/src/domains/rooms/hall-request-routes.ts`             | Exposes advisor-only hall discovery and handles invalid discovery rules.                                                                |
| `apps/api/src/domains/rooms/hall-request-service.ts`            | Supplies readable queue records, ownership-scoped deep links and real notification destinations.                                        |
| `apps/api/src/domains/ai/tools/operation-catalog.ts`            | Excludes the new discovery endpoint from chatbot execution.                                                                             |
| `apps/api/src/domains/rooms/hall-discovery.integration.test.ts` | Adds hall-only discovery, role protection, nonblocking pending requests, legacy identity fallback, notice links and ownership coverage. |
| `apps/web/src/shared/api/halls.ts`                              | Adds generated-contract-based hall API calls with consistent actionable errors and write timeouts.                                      |
| `apps/web/src/pages/rooms/hall-queries.ts`                      | Adds polling, decision/withdrawal mutations and shared cache invalidation.                                                              |
| `apps/web/src/pages/rooms/HallRequestsPage.tsx`                 | Implements role-gated advisor history/search entry, staff queue, inspection, decisions and failure recovery.                            |
| `apps/web/src/pages/rooms/ReserveRoomPage.tsx`                  | Reuses room discovery controls for hall search and reports pending request outcomes separately from reservations.                       |
| `apps/web/src/pages/rooms/queries.ts`                           | Keeps hall and ordinary availability in separate cache entries and dispatches to the appropriate API.                                   |
| `apps/web/src/pages/rooms/components/RoomResult.tsx`            | Provides hall-specific request actions while retaining existing room selection behavior.                                                |
| `apps/web/src/pages/rooms/components/BookingDialog.tsx`         | Reuses the safe submission form for hall requests, including approval copy and idempotent retries.                                      |
| `apps/web/src/pages/rooms/components/ReviewRoomDialog.tsx`      | Opens inspection on a requested date and updates hall eligibility copy for the delivered workflow.                                      |
| `apps/web/src/app/App.tsx`                                      | Registers lazily loaded advisor search/history and staff approval pages.                                                                |
| `apps/web/src/app/WorkspaceLayout.tsx`                          | Adds the staff hall queue destination and keeps sidebar active-state matching specific.                                                 |
| `apps/web/src/app/RouteMetadata.tsx`                            | Supplies task-specific titles for all three hall pages.                                                                                 |
| `apps/web/src/app/search/feature-index.ts`                      | Makes the new destinations discoverable through role-aware navigation search.                                                           |
| `apps/web/src/pages/rooms/hall-workflows.test.tsx`              | Adds withdrawal, rejection, stale-decision recovery, student gating, deep-link and stable submission-retry coverage.                    |
| `docs/room-location-automation.md`                              | Records Step 5B behavior, changed files, database effects and verification limits.                                                      |

### Database effect and verification

No application-data migration, demo initialization or real hall decision was run.
Backend tests wrote fictional records only to disposable replica sets. Browser
review used a temporary local Vite fixture with simulated API responses and made
no database writes; the fixture and server were removed afterward. New requests
will store optional organizer snapshots through the usual transaction. Existing
requests/notices require no backfill, and no booking, teaching, financial, user,
permission or history records were intentionally changed in the application DB.

The starting checkout was clean at HEAD `ddc5228`. All **342** existing tracked
test/fixture/helper paths and root README have no diff; new tests are additive.
No branch, commit or push was created. No external design references were used.

- Focused UI verification: **42 passed** across the new hall suite and unchanged
  student/staff room workflow suites, including safe retry keys and current revisions.
- Focused backend verification: **12 passed** across new discovery and unchanged
  hall lifecycle/HTTP authorization suites, using disposable MongoDB replica sets.
- In-app browser: staff queue, advisor history and search were inspected at
  320 × 568, 390 × 844, 768 × 1024 and 1440 × 900. DOM measurements showed no
  page-level horizontal overflow. Long organizer names, short-screen dialogs,
  disabled rejection without a reason, requested-date inspection, pending submit
  success, withdrawal, approval/queue refresh and empty history were exercised.
  Tab from the withdrawal submit button stayed inside the dialog; successful
  approval returned focus to the page heading.
- These fixture checks do not establish authenticated end-to-end behavior against
  the running application database. Full shell/compact sidebar review, 200% zoom,
  reduced motion, full keyboard/screen-reader coverage, all loading/error variants
  and continuous breakpoint sweeps remain for combined Step 6 verification.
- Early new-test setup/typing issues were corrected without editing existing tests.
  The full gate caught the fixed legacy navigation assertions, so new entry points
  use the staff sidebar and advisor room-page link while preserving established tabs.

Final project-gate results are recorded below.

The full `pnpm check` passed formatting, lint, regenerated contracts, type checks,
API **2,079 passed / 387 MongoDB-gated skipped**, web **661 passed** and both builds.
The final client cache partition was then strengthened by account and role; its
new privacy regression and all seven hall UI tests passed, and `pnpm typecheck`
passed on that final source. Backend code was unchanged after the full gate.
Final frontend-suite/build results are recorded below. The 387 gated tests were
not run by this local gate; the new hall discovery integration tests did run
against their own disposable replica set.

Final frontend follow-up: `pnpm --filter @chronos/web exec vitest run --maxWorkers=4`
exited 0 with **662 passed in 91 files**. A preceding unrestricted follow-up hit
a transient dependency-resolution error in the unchanged student workflow file;
no dependency or protected-test changes were made. `pnpm --filter @chronos/web build`
also exited 0 on the final cache-partition source. Final documentation formatting,
`pnpm format:check`, protected-path diff and `git diff --check` passed.

## Step 6 — Combined verification and delivery documentation

The [delivery guide](room-location-delivery.md) now documents the current five-role
workflow, real authenticated verification setup, operational recovery and browser
evidence. Old ordinary-room walkthroughs now point to Availability and permissions
and distinguish their original DEMO fixtures from the new Verify fixtures.

The reusable `scripts/verify-room-workflows.ts` launcher runs the production API
with six fictional authenticated accounts in a uniquely named disposable MongoDB
replica set. It does not load application environment files or read `MONGODB_URI`.
The optional `--serve` mode exposes the isolated API for browser verification and
writes an ignored local Vite proxy configuration. API/database cleanup runs in
`finally`; no email is sent. The final non-serving run confirmed disposal.

### Actual files added or changed

| File                                        | Reason                                                                                                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/scripts/verify-room-workflows.ts` | Completes the pre-existing draft runner with real-authentication checks, timetable rollback, ownership, cancellation/restoration, weekly permissions and cleanup reporting. |
| `scripts/verify-room-workflows.ts`          | Supplies the root launcher using API-workspace dependencies; this draft was already present at the start of the continuation.                                               |
| `docs/room-location-delivery.md`            | Adds reproducible setup, all five users' workflows, recovery rules, screenshot captions and explicit verification limits.                                                   |
| `docs/room-location-automation.md`          | Records the combined verification, changed files and database effect without replacing the earlier stage evidence.                                                          |
| `docs/room-reservations.md`                 | Links the delivered follow-on permissions and hall approval workflow.                                                                                                       |
| `docs/room-reservations-delivery.md`        | Updates the activation action and links the newer delivery guide.                                                                                                           |
| `docs/room-reservation-workflows.md`        | Replaces obsolete review-only instructions with the combined inspector/permission action and distinguishes fixture sets.                                                    |
| `.agent/follow-ups/room-location-review.md` | Records the manual zoom, reduced-motion, broader state/device and accessibility checks still unverified.                                                                    |

Eight new fictional JPEG captures were added under `docs/screenshots/rooms/`:
`hall-queue-320.jpg`, `hall-queue-390.jpg`, `hall-queue-768.jpg` and
`hall-queue-1440.jpg` record the responsive staff queue;
`hall-inspector-320.jpg` records the short-screen inspector;
`hall-rejection-390.jpg` records mandatory-reason validation;
`hall-request-390.jpg` records advisor submission; and
`personal-calendar-390.jpg` records personal calendar/agenda behavior.
Each is linked and captioned in the delivery guide.

`apps/web/src/app/WorkspaceLayout.tsx` already contained the `sm:min-w-max`
top-bar adjustment at the start. It was preserved and included in the checks,
not newly authored here. No test file or root README was edited, no public API
contract changed, and no branch, commit or push was created.

### Checks and database effect

- `pnpm check`: exit 0, including formatting, lint, API generation, type checking,
  tests and both builds. API **2,079 passed / 387 environment-gated skipped** in
  176 passed/62 skipped files; web **662 passed** in 91 files. The 387 gated cases
  were not run by this gate; they are not counted as passes.
- `pnpm exec tsx scripts/verify-room-workflows.ts --serve`: the original seven
  authenticated workflow groups passed and provided the live browser fixture.
  Coordinator approval and advisor/student actions then used this actual API.
- Final `pnpm exec tsx scripts/verify-room-workflows.ts`: exit 0, **10 workflow
  groups passed**, covering six real sign-ins, role restrictions, staff permission
  activation, teaching exclusion, instant booking, idempotency/ownership, published
  timetable rollback, approval/competing conflict/rejection/withdrawal, closure
  cancellation/notices, changed-permission revalidation, advising/advisor ordinary
  cancellation/restored availability and administrator weekly/staff restrictions.
  An initial new-runner expectation used 403 for cross-owner cancellation; the API
  correctly returned privacy-preserving 404. Only the new runner was corrected.
- `pnpm typecheck`: exit 0 on the expanded runner/application, including generated
  API contracts. Final explicit changed-file formatting, local documentation links
  and `git diff --check` passed.
- Browser: actual coordinator, advisor and normal-student accounts exercised the
  queue, deep links, inspection, approval, hall search/submission/withdrawal,
  required facilities, ordinary booking/cancellation, personal calendar and student
  hall redirect. Queue layouts at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900
  had no measured horizontal overflow; sampled 640/1024 breakpoint transitions
  were also inspected. Short-screen dialog containment, Escape focus restoration,
  approval-heading focus and visible mobile sign-out were observed. See the guide
  for the precise limits; 200% zoom and reduced motion were **not** established.
- Starting point: HEAD `12318ff` with the pre-existing sidebar adjustment and two
  untracked verification launchers. All **345 baseline test-related files** were
  protected by a separate path/SHA-256 manifest and remain unchanged. Root README
  remains unchanged. Temporary API/Vite preview processes were stopped.

**No configured application database was read or changed.** Fixture records,
bookings, requests, permissions, notifications, cancellations and the rolled-back
teaching edit existed only in isolated verification databases. The final run used
`chronos_room_verification_f0b5a12878044996ab259b6d05ff876d` and logged its disposal.
There was no demo migration, production booking/decision, inventory backfill or
application-data cleanup. In-app browser actions used the disposable API as well.

The functional follow-on is delivered. Manual review gaps remain explicitly
tracked in the follow-up; no universal device/accessibility claim is made. Future
club eligibility and advisor event scheduling remain outside the approved scope.
