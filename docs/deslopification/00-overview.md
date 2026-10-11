# Chronos deslopification: stage 1 review

Implementation follow-up: [stage 2 changes and verification](11-implementation.md). The findings and baseline results below describe the original review. Req 58 was deferred during the initial stage 2 pass; the user subsequently authorized its integration. See [Req-58 integration and final verification](12-req58-integration.md) for the current evidence.

Review date: **11 October 2026**, Africa/Cairo. Baseline: **`9eb98553e403fe7279ca0a55c45bd28cf10e9215`**, clean `main` checkout.

**The baseline checks pass, but Sprint 1 is not yet ready to certify as complete.** The review found broken schedule writer/reader integration, seat accounting and template-update consistency, missing coordinator/staff workflows, and output/data-quality defects that the current tests do not catch.

This stage produced reports only. Runtime source, tests and configuration were not changed. No branch or commit was created. Stage 2 should fix the prioritized items below and add meaningful regressions before general style cleanup.

## Review scope and method

Seven Luna 6 review passes covered accounts/security; catalogue/terms/offerings; schedules/advising/requests; notifications/transcripts/finance; demo/tooling/documentation; cross-domain consistency; and independent triage. The primary reviewer independently inspected critical claims, ran project checks, reproduced two defects and consolidated requirement coverage.

The source inventory contains **268 tracked application/tooling text files**, including **181 handwritten TypeScript implementation/support files and 76 test files**. Domain reports enumerate inspected files, relevant callers and tests. The review also covered root configuration/scripts, operational documentation and portable prototypes. All four workbook sheets were used: functional requirements, NFRs, curriculum and Evaluation DB. Third-party dependency sources, generated code, binary assets and original design exports are not claimed as audited application source.

Findings are separated into confirmed source defects, completeness gaps, maintainability work and unverified risks. “Confirmed” ordinarily means a concrete source path establishes the outcome; it does not mean a new runtime regression was run. The test/reproduction limits are explicit in [validation evidence](08-validation.md).

## Validation result

- **`pnpm check` passed:** formatting, lint, API generation, types, tests and both builds.
- **932 tests passed:** 748 API and 184 web.
- **57 MongoDB tests were skipped in 9 files.** The test URI was absent and Docker's Linux engine was unavailable. Database concurrency, rollback and actual demo lifecycle remain unverified.
- Compose configuration validation passed. Node 22.23.1 was available locally; CI/documentation use Node 24, which was not independently rerun here.
- Live reproduction confirmed malformed JSON returning 500; executing the built PDF generator confirmed non-ASCII text becoming question marks.
- No browser acceptance journey, visual PDF rendering, real email delivery or replica-set concurrency run was performed.

## Prioritized fix backlog

P1 items block essential correctness or the joined Sprint 1 workflow. P2 items should be resolved before final acceptance. P3 items are maintenance work. This is the consolidated priority order; domain reports sometimes use descriptive severity labels.

| ID  | Priority            | Finding / concrete consequence                                                                                                                                              | Detailed evidence                                                                             |
| --- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| D01 | P1                  | Standard group assignment clears required validation evidence, so the student's newly assigned processed timetable is hidden.                                               | [03, finding 1](03-scheduling-advising-requests.md)                                           |
| D02 | P1                  | Group assignment does not reserve/release offering seats, allowing stale assigned counts and over-capacity assignment.                                                      | [03, finding 2](03-scheduling-advising-requests.md)                                           |
| D03 | P1                  | Template updates skip academic validation and reconciliation, stranding existing students on stale hidden schedules.                                                        | [03, finding 3](03-scheduling-advising-requests.md)                                           |
| D04 | P1                  | Course deletion checks prerequisites but can orphan offering and schedule references.                                                                                       | [02, finding 1](02-catalogue-terms-offerings.md)                                              |
| F01 | P1                  | Coordinator advisor lookup/add/remove has no web workflow; lookup also lacks a generated contract. Req 11–12 are Sprint 1.                                                  | [06, finding 1](06-code-consistency.md), [07, APP-08](07-shared-application.md)               |
| F02 | P1                  | Normal-student group assignment has neither a registered OpenAPI operation nor client controls. Req 30 is Sprint 1.                                                         | [06, finding 1](06-code-consistency.md), [07, APP-08](07-shared-application.md)               |
| F03 | P1                  | Staff cannot read a student's latest preferences: the only endpoint is restricted to the student. Req 58 is Sprint 1.                                                       | [03, requirement matrix](03-scheduling-advising-requests.md)                                  |
| Q01 | P1 validation gap   | Required CI never starts a replica set or sets the test URI, so database suites silently skip.                                                                              | [05, CI gap](05-tooling-demo-documentation.md), [08](08-validation.md)                        |
| D05 | P2                  | Offering creation bypasses the room-conflict policy and term mutation used by edits.                                                                                        | [02, finding 2](02-catalogue-terms-offerings.md)                                              |
| D06 | P2                  | Incomplete component/meeting structures can be published even though schedule validation rejects them later.                                                                | [02, finding 3](02-catalogue-terms-offerings.md)                                              |
| D07 | P2                  | Roster account status conflates enrollment inactivity with login inactivity and disagrees with student details.                                                             | [01, confirmed bug 1](01-accounts-security.md)                                                |
| D08 | P2                  | Removed advisors retain the advisor role and cannot be restored through coordinator add; it rejects them as already advisors.                                               | [01, confirmed bug 3](01-accounts-security.md)                                                |
| D09 | P2                  | Missing enrollment data is displayed as Active, inventing an academic status.                                                                                               | [01, confirmed bug 2](01-accounts-security.md)                                                |
| D10 | P2                  | Unreleased advising-draft courses are labeled current registration in academic history. This concerns release/classification, not unauthorized access to one's own history. | [03, finding 4](03-scheduling-advising-requests.md), [10](10-triage-verification.md)          |
| D11 | P2                  | Selected-course details omit additional meetings by displaying only the first lecture/tutorial/lab.                                                                         | [03, finding 5](03-scheduling-advising-requests.md)                                           |
| D12 | P2                  | Transcript PDF replaces non-ASCII names/text with question marks.                                                                                                           | [04, finding 1](04-notifications-transcripts-finance.md), [08 reproduction](08-validation.md) |
| D13 | P2                  | Transcript PDF does not measure or wrap unrestricted text, allowing overlap/out-of-page names.                                                                              | [04, finding 2](04-notifications-transcripts-finance.md)                                      |
| D14 | P2                  | Role navigation extends outside mobile viewports; advising students have a dock at least 640px wide.                                                                        | [07, APP-01](07-shared-application.md)                                                        |
| D15 | P2                  | Malformed JSON is returned as 500 server unavailability instead of 400 input error.                                                                                         | [07, APP-02](07-shared-application.md), [08 reproduction](08-validation.md)                   |
| D16 | P2 contract         | Documented schedule term query parameters are discarded; clients receive current-term data. No current web use was found.                                                   | [06, finding 2](06-code-consistency.md)                                                       |
| D17 | P2 error handling   | Advisor routes classify unexpected server/service exceptions as client errors (400).                                                                                        | [06, finding 3](06-code-consistency.md)                                                       |
| D18 | P2 evaluation       | All ten advising demo profiles lack the Evaluation DB sheet's required study-group field.                                                                                   | [05, demo gap](05-tooling-demo-documentation.md)                                              |
| D19 | P2 demo integration | Seeded passed transcript results and academic-history completion data have separate unsynchronized sources; demo academic history can omit completed courses.               | [10, triage](10-triage-verification.md)                                                       |
| R01 | P2 reliability      | Advisor add/remove email failure is swallowed with no durable retry, so required notifications can be lost.                                                                 | [01, reliability improvement](01-accounts-security.md)                                        |
| R02 | P2 concurrency risk | Advisor eligibility is read before student assignment; concurrent removal/deactivation can invalidate it. Not reproduced against MongoDB.                                   | [01, assignment risk](01-accounts-security.md)                                                |
| R03 | P2 environment      | Compose publishes unauthenticated MongoDB on every host interface; reachable peers may access local imported data.                                                          | [05, Mongo exposure](05-tooling-demo-documentation.md)                                        |

The backlog merges repeated observations across reports; duplicate reports do not count as additional issues. Each source finding includes a trigger, recommended fix and regression/check. Scope and semantics that the workbook does not define remain explicit risks, not invented requirements.

## Style and maintenance work

After correctness repairs, unify these concrete patterns without a wholesale rewrite:

- Route input/error/origin conventions and router-owned dependency types; keep unexpected server failures distinct from domain validation errors.
- Public domain lookups/mutations instead of direct access to another domain's models/private helpers; preserve transaction/session scope.
- Course/offerings page-local forms, detail panels and confirmations; the current route components are 906 and 859 lines.
- Identical mutation-lock wrappers and shared UI utilities where behavior actually matches; remove unused options and undocumented endpoint aliases after compatibility review.
- Generated API types instead of schedule error `any` casts; centralize repeated product copy and genuinely shared labels/formatters.
- Replace visible “Requirement N” labels with task-specific product labels. Keep workbook IDs in tests/docs.
- Replace or repair the custom PDF text/serialization path as part of the fidelity/layout fixes; test content and rendering, not only PDF markers.
- Update stale README scope/page descriptions and evaluate route lazy loading against the measured 564.94kB entry chunk warning.

See [06](06-code-consistency.md) and [07](07-shared-application.md) for locations and recommended conventions. Do not consolidate academic rules into frontend-only validation or weaken backend checks during cleanup. The accounts font-only CSS is permitted by the styling guidance; it is not a page-style violation.

## Stage 2 sequence

1. **Restore normal scheduling consistency:** validate published template edits/assignment, persist revision evidence, coordinate conditional capacity reservations/releases and maintain existing student snapshots. Test full assignment-to-read and update-to-read behavior, rollback and competing last-seat assignments.
2. **Protect catalogue/offerings invariants:** referenced-course deletion, create/edit/publish conflict and session checks. Include concurrent creates and occupied/referenced resource cases.
3. **Finish Sprint 1 integration:** coordinator advisor management and assignment workflows; staff preferences view; lifecycle/status fixes. Keep role checks on the backend and use generated contracts.
4. **Repair displayed/exported data:** repeated meetings, academic-history release/completion sources, Unicode/long PDF content, mobile navigation and informative error mapping.
5. **Make acceptance verifiable:** complete required evaluation fixtures, execute database suites in CI/local supported setup, then run `pnpm check` and role-based browser/PDF journeys.
6. **Consolidate style and dead code:** apply the conventions above while preserving behavior; avoid refactoring unrelated working modules merely for symmetry.

Explicit approval is required by the repository's [AGENTS.md](../../AGENTS.md) before creating or renaming a branch and before committing. No such action was needed for this report stage. Stage 2 implementation can be prepared without a commit; approval must precede any requested branch/commit action.

## Reports and traceability

| Report                                                                            | Coverage                                                                            |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [01 — Accounts/security](01-accounts-security.md)                                 | Identity/session/profile/roster/advisor lifecycle and permissions                   |
| [02 — Catalogue/terms/offerings](02-catalogue-terms-offerings.md)                 | Dates, catalogue CRUD/import, teaching slots, conflicts/publication                 |
| [03 — Scheduling/advising/requests](03-scheduling-advising-requests.md)           | Standard schedules, visibility, requests, history, preferences                      |
| [04 — Notifications/transcripts/finance](04-notifications-transcripts-finance.md) | Inbox, attended-year transcript/PDF, wallet and later boundaries                    |
| [05 — Tooling/demo/documentation](05-tooling-demo-documentation.md)               | Evaluation fixtures, CI/Compose, operational docs, portable prototypes              |
| [06 — Code consistency](06-code-consistency.md)                                   | Cross-domain contracts/errors/duplication and unconnected workflows                 |
| [07 — Shared application](07-shared-application.md)                               | App shell/mobile layout, shared UI/API, architecture and runtime error reproduction |
| [08 — Validation](08-validation.md)                                               | Executed checks, environment limitations, acceptance checks                         |
| [09 — Sprint 1 coverage](09-sprint-1-coverage.md)                                 | All 46 Sprint 1 functional requirements and later sprint boundaries                 |
| [10 — Independent triage](10-triage-verification.md)                              | Cross-checks, rejected claims and data integration nuances                          |
| [Source inventory](inventory.json)                                                | Tracked file paths, source hashes, line counts and review ownership                 |

The workbook has **128 numbered functional requirements: 46 Sprint 1 and 82 Sprint 2**. UI/UX evaluation is Sprint 3. Unimplemented later workflows are not counted as current-sprint bugs. Independent verification rejected the initial TypeScript README complaint: the installed TypeScript 7 package provides `tsc`; the TypeScript 6 package provides the compatibility API and `tsc6`. The corrected report retains that verification rather than recommending a false fix.
