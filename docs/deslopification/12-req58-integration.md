# Req-58 integration and final verification

Date: **11 October 2026**, Africa/Cairo. The user authorized committing the earlier Sprint 1 work, completing Req-58, merging its branch into `refactor/sprint-1-code-quality`, and opening a PR. This supersedes the earlier explicit Req-58 deferral; the earlier review and implementation reports remain historical evidence.

Three Luna agents reviewed API permissions and academic scope, client integration/style, and test/documentation coverage. The original feature commits are preserved alongside the completion commit; integration uses a merge commit rather than rewriting shared history.

## Findings and fixes

- Administrators could render the staff preferences card despite its correctly restricted API. The timetable gate now permits only Advisors and Coordinators, matching the drawer and backend. Req52 permits Advisors to view students assigned to other Advisors, so no unsupported assignment restriction was added.
- Staff queries explicitly disabled focus refresh. Staff reads now refresh on focus, have a manual refresh action, and are invalidated after a preference save. Student-keyed caching and sign-out cache clearing preserve isolation.
- An empty saved list or note-only submission could be described as never submitted. The card distinguishes saved submissions using revision/update time and retains the optional note and non-blocking empty state.
- The long row renderer now uses a typed presentation helper and a small row component with complete static Tailwind badge utilities. The student preferences page uses the shared lazy-route pattern.
- The PDF test dependencies were absent from the lockfile importer. Regenerating the lockfile from existing package declarations restored reproducible frozen installs. A trailing space in the bundled font notice was removed without changing its wording or attribution.

## Requirement boundary

Req58's current-term preferences endpoint and staff read panel are implemented in the student drawer and `/timetable`. They show persisted priority order, note and Cairo update time. Missing or cleared preferences do not hide the existing schedule. Reads never change academic state, capacity or schedules, and preferences cannot bypass scheduling rules.

Full draft creation/editing belongs to the still-incomplete Sprint 2 workflow. This integration supplies the reusable staff panel and its present read context; it does not certify a live draft builder. README Build Status and the requirement-based scenario guide preserve this limitation.

## Observed verification

- Req58 branch: `pnpm check` passed **1,014 tests** (822 API, 192 web), with no skipped integration tests, plus formatting, lint, generated contract/type checks and builds.
- Combined branch: `pnpm check` passed **1,079 tests** (877 API in 65 files; 202 web in 26 files), with no skipped tests, plus formatting, lint, API generation, all type checks and both production builds. Environment: Node 24.13.0, Windows, MongoDB 8.3 single-member replica set `chronos-req58` on loopback port 27018; tests use random disposable databases.
- `pnpm install --frozen-lockfile` passed after lockfile reconciliation. The JavaScript entry chunk is **283.34 kB / 89.63 kB gzip**. The existing symbols font remains 970.19 kB.
- Real authenticated demo HTTP acceptance covers empty reads, submission of all six preference variants, reordered revision updates, Advisor/Coordinator reads, forbidden roles and an unchanged nonempty timetable. Mongo persistence checks cover latest timestamps, current-term isolation and post-deadline non-mutating reads.
- Browser checks used an isolated fictional demo database. Student submission was visible to both staff roles with correct ranking/note/update time; an unsubmitted student retained its visible timetable; Normal Students and Administrators had no restricted card. Manual refresh retrieved the existing submission. The [new screenshot](../screenshots/08-staff-scheduling-preferences.jpg) is embedded in README. Unexecuted manual cases remain Pending.

External SMTP delivery, payment providers and the complete Sprint 2 draft-builder workflow were not exercised. This is local evidence; the PR's remote CI result is reported separately when available.
