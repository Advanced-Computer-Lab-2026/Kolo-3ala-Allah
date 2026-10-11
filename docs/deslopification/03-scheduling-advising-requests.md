# Scheduling, advising, and requests review

Review scope: schedule and request APIs, advising APIs (including preferences and academic history), their models/contracts/tests, and the matching client pages/adapters/tests. The workbook at `.agent/requirements/requirements.md` is the functional authority. `docs/architecture.md` and `docs/schedules.md` were read as requested. This is a read-only review of production code; the only created file is this report. No full `pnpm check` or focused test run was performed.

## Findings

### [P1] A newly assigned normal-student schedule is hidden because assignment clears required validation evidence

**Trigger and impact:** A Coordinator assigns or reassigns a normal student to a published group using `PUT /api/schedules/standard-group`. The writer stores the template assignments but sets `validation.revision`, `checkedAt`, and `checkedBy` to null in [service.ts:240](../../apps/api/src/domains/schedules/service.ts#L240). The reader requires those fields to match the current revision in [calendar-service.ts:100](../../apps/api/src/domains/schedules/calendar-service.ts#L100), adds a blocking issue when they are absent, then returns `availability: "not-released"` to the student in [calendar-service.ts:130](../../apps/api/src/domains/schedules/calendar-service.ts#L130). Thus every schedule created through the normal assignment path is unavailable to the student, despite Req 30 saying assignment creates a processed schedule and Req 31 allowing a Normal Student to view their processed schedule. The assignment unit test explicitly locks in the null evidence at `apps/api/src/domains/schedules/service.test.ts` (the assignment expectation around lines 307–350), while calendar tests seed validation evidence manually.

**Minimal fix:** Since standard templates are validated before publication, record validation evidence for the assigned template/revision as part of the assignment transaction, or validate the copied assignments and persist the resulting evidence in that same transaction. Keep the evidence tied to the exact schedule ID/revision.

**Regression test:** Create/assign a valid published template with `assignStandardScheduleGroup`, then read it as its Normal Student through `calendarService.getWeeklySchedule`; assert it is available, processed, and exposes the expected sessions. Also retain a negative case where invalid or stale template data cannot be released.

**Status:** Confirmed by writer and reader path; focused runtime test not run.

### [P1] Standard group assignment ignores slot capacity and never reserves seats

**Trigger and impact:** A Coordinator assigns one or more normal students to a published group whose lecture/tutorial/lab slots have limited capacity. `assignStandardScheduleGroup` writes a `StudentSchedule` and workflow action inside its transaction ([service.ts:240](../../apps/api/src/domains/schedules/service.ts#L240)); it neither conditionally checks remaining seats nor changes `CourseOffering.slots[].assignedStudentCount`. The offerings service calculates remaining seats from that persisted count in `apps/api/src/domains/offerings/service.ts:115-128`, and schedule validation treats the same field as authoritative at `apps/api/src/domains/schedules/validation.ts:85`. Repeated or concurrent group assignment can therefore exceed slot capacity while reads still see the old count and treat schedules as valid. The count is also used to prevent reducing capacity below assigned students and deleting occupied slots.

**Minimal fix:** In the assignment transaction, compute the previous and new slot sets, conditionally reserve each newly used seat only when `assignedStudentCount < maximumCapacity`, release seats no longer used, and fail the whole assignment if a conditional write loses a race. Keep schedule, workflow, and capacity updates in one transaction.

**Regression test:** Assign the final available seat successfully, then assert the next assignment fails without changing either student's schedule/workflow or any slot count. Add concurrent assignment attempts for one remaining seat and assert exactly one commits.

**Status:** Confirmed no capacity read/write exists in the assignment transaction; focused transaction test not run. This is a capacity and atomicity issue in the existing Sprint 1 assignment operation.

### [P1] Updating a published template strands already assigned students on stale schedules

**Trigger and impact:** A Coordinator updates a group template after a student has been assigned, or saves an invalid slot selection in the editor. [standard-template-service.ts:38](../../apps/api/src/domains/schedules/standard-template-service.ts#L38) replaces only `StandardScheduleTemplate.assignments`; unlike template creation, it does not validate the replacement against current courses, offerings, revisions, slots, capacity, and clashes, and it does not update or reject referenced `StudentSchedule` records. The calendar reader compares the current template assignment key with the student's stored assignment key in [calendar-service.ts:120](../../apps/api/src/domains/schedules/calendar-service.ts#L120). Once they differ, it reports a blocking mismatch; for a student, [calendar-service.ts:130](../../apps/api/src/domains/schedules/calendar-service.ts#L130) hides the whole schedule as `not-released`. This affects the existing group's students as soon as Req 29's update operation changes any assignment. A newly assigned student can also receive the invalid template as their schedule.

**Minimal fix:** Revalidate template assignments against the current term and published offerings inside the update transaction. Then preserve consistency for current users by updating/revalidating their standard schedules and revision evidence, or reject updates while referenced schedules exist and require deliberate reassignment. Do not leave stored schedules silently stale.

**Regression test:** Reject an update with a missing slot, stale offering revision, clash, or capacity issue. Also assign a normal student, update a valid published template, then read the student's timetable; assert the supported outcome (updated valid schedule or explicit rejected update), and verify no student receives an indefinitely hidden schedule because the template and snapshot diverged.

**Status:** Confirmed from update and read paths; focused runtime test not run.

### [P2] Academic history labels unreleased advising-draft assignments as current courses

**Trigger and impact:** An Advising Student requests their own academic history while an advisor has saved a private or incomplete draft. The route authorizes self-access in `apps/api/src/domains/advising/routes.ts`; `getAcademicHistory` reads the student's current-term `StudentSchedule` directly at [academic-history-service.ts:20](../../apps/api/src/domains/advising/academic-history-service.ts#L20) and places every assignment code in `currentCourses` at [academic-history-service.ts:30](../../apps/api/src/domains/advising/academic-history-service.ts#L30), without checking workflow release, validation evidence, or schedule visibility. The page labels these as current courses. Req 54 does require a current-courses section, so the defect is specifically that a proposed, incomplete or unapproved draft is treated as the student's current registration. It also bypasses the unreleased-draft read boundary documented in `docs/schedules.md`, which says hidden drafts return no assignments or course names.

**Minimal fix:** Only classify assignments as current courses when the current-term schedule is student-visible and validated. If staff needs draft context on the advising details page, present draft assignments as a separate clearly labeled schedule state; keep the student's academic history consistent with Req 54's meaning of current courses.

**Regression test:** For a self-request by an Advising Student, provide a current-term draft with assigned course codes but no valid release and assert it is not classified as registered `currentCourses`. Add a released and processed case that still returns the expected current courses.

**Status:** Confirmed schedule records are mapped to `currentCourses` without validation; focused runtime test not run. This is a student-facing data classification and visibility-policy issue, not a claim that a student cannot view their own academic record. Existing `req54-academic-history.test.ts` verifies route role checks with a stubbed history but does not exercise draft visibility.

### [P2] The registered-course detail page drops repeated sessions of the same component

**Trigger and impact:** A course has multiple required lecture, tutorial, or lab meetings in a week (supported by the curriculum and `requiredSessions`). The API constructs `RegisteredCourse.slots` with every session, but the detail page renders only the singular `lecture`, `tutorial`, and `lab` properties. The service selects the first session of each component at [service.ts:382](../../apps/api/src/domains/schedules/service.ts#L382); `SchedulePage.tsx` uses those singular fields for the detail cards and summary around lines 385–414 and never reads `activeCourse.slots`. A student selecting that course therefore sees only its first lecture/tutorial/lab session in the course-detail workflow, although the weekly calendar does show all sessions. This makes the Req 33 course detail incomplete for courses whose components meet more than once weekly.

**Minimal fix:** Render all `slots` grouped by component with group, day, time, location, and instructor. The current `ScheduleSlot` mapping does not retain `sessionNumber`; add it to the backend contract and regenerate types only if the UI needs to display that identifier. Retain the singular fields only for compatibility if other callers still need them.

**Regression test:** Render a course with two lecture sessions and assert both meetings, times, rooms and instructors appear in the selected-course detail view; keep a zero-session component case for components not required by that course.

**Status:** Confirmed API returns every slot while the client only renders first-per-component fields; focused UI test not run.

## Sprint and requirements coverage

Sprint numbers below come from the `Sprint` cells in the Functional Requirements sheet. “Missing” means no implementation was found in the scoped source; Sprint 2 items are identified as planned later work rather than current-sprint defects. Tests listed are the most relevant tests found, not a claim that every rule is covered.

| Requirement                                                       | Sprint | Coverage found                                                                                                                                                                                                                                                                                                  | Relevant tests / notes                                                                                                                                                                         |
| ----------------------------------------------------------------- | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Req 28 create standard template                                   |      1 | Implemented: Coordinator template creation validates published offerings and schedule clashes.                                                                                                                                                                                                                  | `standard-template-creation.test.ts`, `.routes.test.ts`, `.integration.test.ts`; web `standard-template-creation.test.tsx`.                                                                    |
| Req 29 update standard template                                   |      1 | Implemented, but updates do not validate replacement assignments or preserve/reconcile assigned student snapshots (Finding 3).                                                                                                                                                                                  | `req29-standard-template-update.test.ts` checks update path, not academic validity or affected assigned students.                                                                              |
| Req 30 assign/reassign normal student                             |      1 | API operation exists, but no client assignment control or adapter was found; backend also clears validation evidence and ignores slot capacity (Findings 1 and 2).                                                                                                                                              | `service.test.ts` asserts transaction and currently expects null validation; no seat reservation test. `rg` found no web caller of `/api/schedules/standard-group`.                            |
| Req 31 weekly schedule visibility                                 |      1 | Implemented: own and role-scoped reads, current-term selection, release checks, staff issue visibility, calendar and day list.                                                                                                                                                                                  | API `calendar-service.test.ts`, `visibility.test.ts`; web `calendar.test.ts`, `schedules.test.ts`. Assignment evidence issue is Finding 1; template mismatch is Finding 3.                     |
| Req 32 registered courses and hours                               |      1 | Implemented through legacy `/my-schedule` API and `SchedulePage`.                                                                                                                                                                                                                                               | `service.test.ts`, `routes.test.ts`; web schedule tests.                                                                                                                                       |
| Req 33 selected course session details                            |      1 | Partially implemented: API returns all per-course `slots`, but the page displays only one session per component (Finding 5).                                                                                                                                                                                    | `service.test.ts`, `routes.test.ts`; web schedule tests do not cover repeated component meetings in detail view.                                                                               |
| Req 34 whole-schedule swap destinations                           |      1 | Implemented: exact term and course-code set, complete inspected destination schedules.                                                                                                                                                                                                                          | `destination-service.test.ts`, request service/routes tests, web `requests.test.ts`.                                                                                                           |
| Req 35 submit swap request                                        |      2 | Basic submission is implemented ahead of sprint: deadline checked in Cairo-aware term helper, processed schedule required, desired groups revalidated, one open request enforced by unique partial index.                                                                                                       | `req35-swap-request.test.ts`, request service/routes tests and web request test. Atomic completion is later Req 37 and absent.                                                                 |
| Req 36 open swaps eligible to complete                            |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No matching route, service, UI flow, or test.                                                                                                                                                  |
| Req 37 complete swap atomically                                   |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No completion operation or transaction/capacity/group exchange test.                                                                                                                           |
| Req 38 view own submitted/completed swaps                         |      2 | Missing.                                                                                                                                                                                                                                                                                                        | Model supports statuses, but no own-request list/read route or UI.                                                                                                                             |
| Req 39 withdraw own open swap                                     |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No withdrawal route, conditional status transition, or test.                                                                                                                                   |
| Req 40 advising student requests slot change                      |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No slot-change request model/service/route/UI.                                                                                                                                                 |
| Req 41 view own slot-change requests                              |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 42 withdraw pending slot-change request                       |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 43 Advisor/Coordinator slot-change queue                      |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 44 search slot-change requests                                |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 45 filter slot-change requests                                |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 46 open slot-change details                                   |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No implementation found.                                                                                                                                                                       |
| Req 47 compare alternatives, capacity and clashes                 |      2 | Missing.                                                                                                                                                                                                                                                                                                        | Generic schedule validation exists, but no request-specific comparison flow.                                                                                                                   |
| Req 48 approve/reject slot change atomically                      |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No request decision path or atomic slot-capacity update.                                                                                                                                       |
| Req 49 processed schedule export/print                            |      1 | Implemented for the student's processed schedule.                                                                                                                                                                                                                                                               | API `export.test.ts`; web `export.test.tsx`.                                                                                                                                                   |
| Req 50–53 advising roster, search, filters, student details       |      1 | Implemented for Advisor access, including students assigned to other Advisors.                                                                                                                                                                                                                                  | `req51-search.test.ts`, `req52-filters.test.ts` and `.integration.test.ts`, `req53-details.test.ts`, `routes.test.ts`; client filter tests.                                                    |
| Req 54 academic history                                           |      1 | Implemented for self, Advisor, and Coordinator. Unreleased draft assignments are incorrectly labeled current courses (Finding 4).                                                                                                                                                                               | `req54-academic-history.test.ts` checks route authorization and response passthrough, not service data visibility.                                                                             |
| Req 55–56 attended-year transcript and PDF                        |      1 | Implemented in the separate `transcripts` domain/page; outside the narrow file inventory below but reviewed for requirement mapping.                                                                                                                                                                            | Transcript service tests and `demo-system.integration.test.ts`; client transcript adapter/page.                                                                                                |
| Req 57 scheduling preference submission                           |      1 | Implemented with Cairo deadline, current-term binding, published/eligible group validation, revision-based optimistic concurrency, and ranked preferences.                                                                                                                                                      | `preferences-service.test.ts`, persistence integration, routes test; client preference tests.                                                                                                  |
| Req 58 staff view of submitted preferences                        |      1 | Missing. `/api/advising/preferences` is restricted to the Advising Student's own record; there is no student-targeted read for Advisors/Coordinators. The later draft builder (Req 62) is Sprint 2, but Req 58 itself is Sprint 1 and explicitly requires viewing latest preferences, priority and update time. | `preferences-routes.test.ts` confirms student-only role behavior; no staff read test/route. Add a scoped read endpoint/service and test Advisor/Coordinator authorization and latest revision. |
| Req 59 reason, allowance, status and bachelor eligibility         |      2 | Not found as complete calculated view; related roster/student details expose some profile/workflow fields. Treat as planned Sprint 2 pending a domain-level audit.                                                                                                                                              | Req-specific bachelor eligibility/allowance tests not found in scoped files.                                                                                                                   |
| Req 60 add eligible bachelor project                              |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No schedule builder mutation.                                                                                                                                                                  |
| Req 61 failed/unattended mandatory candidates                     |      1 | Implemented; excludes courses with approved removal. Candidate source uses all failed/unattended records, not an explicit latest-attempt projection; confirm transcript data semantics before changing.                                                                                                         | `req61-mandatory-candidates.test.ts`.                                                                                                                                                          |
| Req 62–64 draft schedule and mandatory selection/removal request  |      2 | Missing.                                                                                                                                                                                                                                                                                                        | No draft writer, selection operation or removal-request creation path in scoped routes.                                                                                                        |
| Req 65–68 coordinator removal-request queue/search/filter/details |      2 | Missing.                                                                                                                                                                                                                                                                                                        | The removal-request model exists, but there are no coordinator endpoints/pages/tests.                                                                                                          |

### Observed scope boundaries

- `docs/schedules.md` explicitly says the read feature does not implement separate schedule-building, release, processing, approval/payment, or reopening operations. Treat those as planned writer work. The findings above concern already exposed Sprint 1 assignment/template update operations and an existing history endpoint.
- Whole-schedule swap completion and slot-change flows are Sprint 2. Their absence is recorded as coverage status, not reported as a present defect.
- Academic transcripts have their own `transcripts` domain and page. Req 55–56 are present there; they are not an omission from this advising academic-history page.
- Standard group assignment and template update are live Sprint 1 operations, so their consistency failures are not deferred schedule-builder scope.

## Review observations

- Request creation rechecks both eligibility and deadline after loading the current schedule, and the partial unique index closes the duplicate-open-request race. Completion is not implemented yet, so there is no atomic exchange path to assess.
- Preference persistence uses a unique student/term key and revision-conditional updates. Term selection and deadline decisions use the term service's `Africa/Cairo` helper; action timestamps are stored as instants.
- `apps/api/src/domains/requests/routes.ts:24-27` exposes `/api/requests/eligible-groups` as a second alias for `/api/requests/swap-destinations`; it is absent from the OpenAPI contract and has no client use found. This is removable duplicate surface, not a confirmed user-facing defect.
- `getStudentSchedule` in `apps/api/src/domains/schedules/service.ts` accepts optional term options, while its route ignores query parameters and the current implementation always uses the profile's current term through the calendar service. The only client call found omits the option, so this is currently dead adapter surface rather than a triggered bug.

## Reviewed file inventory

### API schedules

- `apps/api/src/domains/schedules/calendar-contract.ts`
- `apps/api/src/domains/schedules/calendar-service.ts`
- `apps/api/src/domains/schedules/calendar-service.test.ts`
- `apps/api/src/domains/schedules/contract.ts`
- `apps/api/src/domains/schedules/demo-schedules.ts`
- `apps/api/src/domains/schedules/destination-service.test.ts`
- `apps/api/src/domains/schedules/export-service.ts`
- `apps/api/src/domains/schedules/export.test.ts`
- `apps/api/src/domains/schedules/model.ts`
- `apps/api/src/domains/schedules/req29-standard-template-update.test.ts`
- `apps/api/src/domains/schedules/routes.ts`
- `apps/api/src/domains/schedules/routes.test.ts`
- `apps/api/src/domains/schedules/service.ts`
- `apps/api/src/domains/schedules/service.test.ts`
- `apps/api/src/domains/schedules/standard-template-creation.integration.test.ts`
- `apps/api/src/domains/schedules/standard-template-creation.routes.test.ts`
- `apps/api/src/domains/schedules/standard-template-creation.test.ts`
- `apps/api/src/domains/schedules/standard-template-creation.ts`
- `apps/api/src/domains/schedules/standard-template-service.ts`
- `apps/api/src/domains/schedules/test-support.ts`
- `apps/api/src/domains/schedules/validation.ts`
- `apps/api/src/domains/schedules/validation.test.ts`
- `apps/api/src/domains/schedules/visibility.ts`
- `apps/api/src/domains/schedules/visibility.test.ts`
- `apps/api/src/domains/schedules/workflow.ts`
- `apps/api/src/domains/schedules/workflow.test.ts`

### API requests

- `apps/api/src/domains/requests/contract.ts`
- `apps/api/src/domains/requests/model.ts`
- `apps/api/src/domains/requests/req35-swap-request.test.ts`
- `apps/api/src/domains/requests/routes.ts`
- `apps/api/src/domains/requests/routes.test.ts`
- `apps/api/src/domains/requests/service.ts`
- `apps/api/src/domains/requests/service.test.ts`

### API advising

- `apps/api/src/domains/advising/academic-history-service.ts`
- `apps/api/src/domains/advising/contract.ts`
- `apps/api/src/domains/advising/model.ts`
- `apps/api/src/domains/advising/preferences-contract.ts`
- `apps/api/src/domains/advising/preferences-model.ts`
- `apps/api/src/domains/advising/preferences-persistence.integration.test.ts`
- `apps/api/src/domains/advising/preferences-routes.test.ts`
- `apps/api/src/domains/advising/preferences-routes.ts`
- `apps/api/src/domains/advising/preferences-service.test.ts`
- `apps/api/src/domains/advising/preferences-service.ts`
- `apps/api/src/domains/advising/req51-search.test.ts`
- `apps/api/src/domains/advising/req52-filters.integration.test.ts`
- `apps/api/src/domains/advising/req52-filters.test.ts`
- `apps/api/src/domains/advising/req53-details.test.ts`
- `apps/api/src/domains/advising/req54-academic-history.test.ts`
- `apps/api/src/domains/advising/req61-mandatory-candidates.test.ts`
- `apps/api/src/domains/advising/routes.test.ts`
- `apps/api/src/domains/advising/routes.ts`
- `apps/api/src/domains/advising/service.ts`

### Client schedules, requests, advising, and API adapters

- `apps/web/src/shared/api/requests.ts`
- `apps/web/src/shared/api/schedules.ts`
- `apps/web/src/shared/api/transcripts.ts` (separate Req 55–56 transcript adapter)
- `apps/web/src/pages/schedules/calendar.test.ts`
- `apps/web/src/pages/schedules/calendar.ts`
- `apps/web/src/pages/schedules/components/CalendarGrid.tsx`
- `apps/web/src/pages/schedules/components/CreateStandardTemplateForm.tsx`
- `apps/web/src/pages/schedules/components/DayList.tsx`
- `apps/web/src/pages/schedules/components/ScheduleExportActions.tsx`
- `apps/web/src/pages/schedules/components/ScheduleSummaryCard.tsx`
- `apps/web/src/pages/schedules/components/WeeklyCalendar.tsx`
- `apps/web/src/pages/schedules/export.test.tsx`
- `apps/web/src/pages/schedules/export.ts`
- `apps/web/src/pages/schedules/PrintSchedulePage.tsx`
- `apps/web/src/pages/schedules/queries.ts`
- `apps/web/src/pages/schedules/SchedulePage.tsx`
- `apps/web/src/pages/schedules/schedules.test.ts`
- `apps/web/src/pages/schedules/SchedulesPage.tsx`
- `apps/web/src/pages/schedules/standard-template-creation.test.tsx`
- `apps/web/src/pages/schedules/StandardScheduleTemplatesPage.tsx`
- `apps/web/src/pages/schedules/template-creation-form.ts`
- `apps/web/src/pages/requests/components/DestinationGroupCard.tsx`
- `apps/web/src/pages/requests/requests.test.ts`
- `apps/web/src/pages/requests/RequestsPage.tsx`
- `apps/web/src/pages/advising/AcademicHistoryPage.tsx`
- `apps/web/src/pages/advising/advising-student-filters.test.tsx`
- `apps/web/src/pages/advising/advising-student-filters.ts`
- `apps/web/src/pages/advising/AdvisingStudentsPage.tsx`
- `apps/web/src/pages/advising/components/SchedulingPreferencesForm.tsx`
- `apps/web/src/pages/advising/preferences-form.ts`
- `apps/web/src/pages/advising/preferences-interactions.test.tsx`
- `apps/web/src/pages/advising/preferences-queries.ts`
- `apps/web/src/pages/advising/preferences.test.tsx`
- `apps/web/src/pages/advising/queries.ts`
- `apps/web/src/pages/advising/SchedulingPreferencesPage.tsx`
- `apps/web/src/pages/home/components/TodayScheduleCard.tsx` (shared weekly-schedule adapter consumer)
- `apps/web/src/pages/home/HomePage.tsx` (Cairo day clock and card composition)
- `apps/web/src/pages/home/today.test.ts`
- `apps/web/src/pages/home/today.ts`
- `apps/web/src/pages/transcripts/TranscriptPage.tsx` (separate Req 55–56 transcript page)

### Read-only dependencies and governing references inspected

- `apps/api/src/domains/accounts/schedule-context.ts`
- `apps/api/src/domains/accounts/service.ts` (public service exports)
- `apps/api/src/domains/accounts/roster-service.ts` (used by advising list/details)
- `apps/api/src/domains/terms/service.ts`
- `apps/api/src/domains/offerings/service.ts`
- `apps/api/src/domains/courses/service.ts`
- `apps/api/src/domains/transcripts/contract.ts`, `routes.ts`, `service.ts`, `service.test.ts` (Req 55–56 mapping)
- `apps/web/src/shared/api/schema.d.ts` (generated client paths checked; not edited)
- `docs/architecture.md`
- `docs/schedules.md`
- `.agent/requirements/requirements.md` (all four extracted workbook sheets read; functional requirements used for this matrix)
