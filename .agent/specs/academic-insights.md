# Feature: Academic insights and AI recommendations

## User story

**As an** Advisor, Coordinator or Administrator
**I should be able to** view academic trends for the students within my access
scope and get AI conclusions and recommendations for the whole group and for
each student on their details page.

**As a** Normal Student or Advising Student
**I should** receive one AI recommendation notification per semester (academic
term) based on my own academic record.

This feature is not in the course workbook. Read `AGENTS.md`,
`docs/architecture.md` and `.agent/follow-ups/` before starting. The workbook's
academic rules (hour allowances, probation, prerequisites, offering seasons,
bachelor eligibility) still apply to every recommendation.

## Access (least privilege, enforced on the backend)

| Role                      | Insights page and student recommendations          | Per-semester notification |
| ------------------------- | -------------------------------------------------- | ------------------------- |
| Advisor                   | Only their assigned students (`assignedAdvisorId`) | —                         |
| Coordinator               | All students, normal and advising                  | —                         |
| Administrator             | Whole university                                   | —                         |
| Normal / Advising Student | No access                                          | Their own only            |

- Filters (major, semester, student type, term) narrow a scope but never widen it.
- Scope is resolved from the session on every request, including AI tool calls
  and cache reads. Never trust a scope or student ID sent by the client.
- This is intentionally stricter than the workbook's advisor roster rule (Advisors
  may view all advising students). Insights follow least privilege: assigned
  students only.

## 1. Trends (insights page)

Calculate trends per academic term from the stored records:

- **Term GPA:** calculated from `CourseAttemptResult` records, including makeups,
  weighted by catalogue credit hours. Calculate it from the stored results rather
  than adding GPA snapshots. On the GUC scale a lower GPA is better, and
  probation is GPA 3.70 or above. Charts and wording must reflect this direction.
- **Academic standing:** students moving onto or off probation.
- **Courses:** pass, fail and makeup rates per course and term.
- **Progress:** completed hours against the hours expected for the student's
  semester.
- **Bachelor eligibility:** gaps, i.e. incomplete semester 1–6 courses and
  incomplete English/RPW courses.
- **Advising:** how advising reasons are split, time spent in each workflow
  status, and blocking steps.

Every view states its scope, the terms it covers and how many students it
includes. Empty data is labelled as empty, never shown as zero.

### Expandable summaries

- Flagged groups appear as short summaries, e.g. "8 students with 2+ failed
  courses this term".
- Each summary expands to the list of students behind it, showing readable names
  and the reason each was flagged.
- Each listed student opens their details (the existing `StudentDetailsDrawer`).
- Lists contain only students in the viewer's scope.

## 2. Group AI analysis (insights page)

- **Runs on demand:** the staff member requests it for their current scope and
  filters.
- **Inputs:** aggregated metrics only. No names, student IDs or emails, and
  nothing outside the requester's scope.
- **Output:** conclusions and recommended actions.
  - Each point cites the metric it is based on.
  - Possible causes are labelled as suggestions, not facts.

## 3. Per-student AI recommendations (staff, student details)

- **Where:** on the student details view. Visible only to staff who can see that
  student.
- **Runs on demand.**
- **Inputs:** that student's own record: term results, remaining courses,
  prerequisites, offering seasons, standing, hour allowance, bachelor
  eligibility and workflow status. Names, student IDs and emails are left out of
  what is sent to the AI.
- **Rules first:** the backend works out which options are actually allowed,
  such as eligible courses for the next term, the hour limit and missing
  eligibility requirements. The AI may only explain and rank those options. It
  must not propose anything that breaks prerequisites, offering seasons or hour
  limits.
- **Output:** a short assessment and recommended next steps, such as a course
  plan, an advising focus or a follow-up. Each point cites the record fact it is
  based on.
- **Semester history:** this view also shows the per-semester notifications
  sent to the student (section 4), so staff know what the student was told.

## 4. Per-semester student recommendation notification

- **Schedule:** each student receives one recommendation per academic term (a
  record in the terms domain), sent when the term begins (`startsAt`, interpreted
  in `Africa/Cairo`). This arrives before the term's `advisingDeadline`, while
  the student can still act on course advice.
  - A backend worker checks periodically for terms that have started and haven't
    been processed yet. Follow the pattern of `startAdvisingDeadlineReminderWorker`
    in `apps/api/src/domains/notifications/deadline-reminders.ts`, started from
    `apps/api/src/server.ts`.
  - Default seasons: Winter and Spring. Summer is included only if the team
    decides so (see Open decisions).
- **Catch-up:** if the server was down when a term started, a later run sends
  any missing notifications, but only until that term's `advisingDeadline`.
  After the deadline, the term is skipped rather than sent late.
- **Recipients:** active Normal and Advising Students who have recorded results
  from at least one completed term. Skip students with no usable data; never
  send generic filler.
- **Content:** written for the student and focused on the term that just
  started.
  - Give 1–3 concrete, rule-grounded next steps, e.g. "You're eligible for X
    this Winter", "Complete RPW to become eligible for the bachelor project" or
    "Probation limits you to N hours this term".
  - Use an encouraging, factual tone.
  - Don't include risk scores, failure predictions, comparisons with other
    students, or staff-only assessment text.
- **Delivery:** publish through the existing `notifications.publish` producer
  API (see `docs/notifications.md`).
  - `type`: `insights.term-recommendation`.
  - `eventId`: `insights:term:<studentUserId>:<academicTermId>`, so there is
    exactly one notification per student per term and retries are idempotent.
  - `actionUrl`: the most relevant existing page for the top recommendation.
  - Respect the producer's title/body length limits.
- **Storage:** store the generated recommendation with its term, UTC generation
  time and the records it used, so staff (section 3) and the assistant (section 6) can read it.
- **AI failure:** that student's notification is not sent; the next run retries
  it, until the term's advising deadline. Log the failure. A failure for one
  student must not stop the batch.
- **Cost:** batch the run, cap concurrency, and use the fast model configuration
  unless quality requires the smart model.
- **Manual trigger for demos and tests:** a backend script (e.g.
  `pnpm insights:term-recommendations --term <academicTermId>`) that runs one
  cycle for a given term. Don't add a client-accessible endpoint.

## 5. Cache and staleness

- **What is cached:** each group analysis, per-student recommendation and
  per-semester student recommendation, together with:
  - its scope key (role scope and filters, or the student);
  - the model;
  - the generation time (UTC);
  - the date of the latest record it used.
- **Scope keys:** each cache key is tied to one scope. One Advisor never reads
  another Advisor's cached analysis.
- **When a result is out of date:** a relevant record changing after generation
  marks it outdated. Examples: a new or updated result or makeup, a standing or
  semester change, an advisor assignment change, or a workflow status change.
- **On the page:** show the cached result with its generation time and an
  "Out of date" notice when it applies, plus a Regenerate action for staff.
  Regenerating replaces the cached entry for that scope.
- **If the AI fails:** trends and record data still render, and the error
  appears beside Regenerate with a way to retry. Never show an outdated result as
  current.

## 6. AI assistant integration

Add read-only tools to the existing assistant tool registry
(`apps/api/src/domains/ai/tools/`):

- **Staff:** read the cached group insights and per-student recommendations
  within the asking user's scope.
- **Students:** read only their own latest per-semester recommendation.
- **Freshness:** every answer that uses cached data must state when it was
  generated and whether it is out of date. Enforce this through tool output that
  includes `generatedAt` and `isStale`, plus an instruction in the system prompt.
- **Regenerating:** the assistant may offer to regenerate a staff analysis
  through the existing confirmed-action flow (`pending-actions.ts`). It never
  regenerates silently. Students cannot regenerate.

### Teach the assistant: RAG knowledge, tools, catalog and page links

Follow the pattern of commit `9ff73db` ("teach the assistant rooms, halls,
events and clubs"), which updated the same places for earlier features.

- **RAG knowledge:**
  - Add an "Academic insights and recommendations" section to
    `docs/assistant-feature-guide.md`. This file is already in the RAG corpus
    (`POLICY_DOC_FILES` in `apps/api/src/domains/ai/rag/parser.ts`).
  - Explain in user terms:
    - who can use the feature and what each role's scope is;
    - what the trends cover;
    - on-demand analysis and regeneration;
    - the per-semester student notification (when it arrives, what it contains, that
      it is advisory);
    - what "Out of date" means;
    - that AI output never changes records;
    - which assistant tools reach the feature.
  - Write it for users, not as implementation notes.
  - If you also add `docs/academic-insights.md` to the corpus, make sure the two
    files don't contradict each other.
- **Retrieval synonyms:** add terms such as insight, trend, analytics, GPA
  trend, probation trend, recommendation, semester recommendation, at-risk,
  out of date and regenerate to `DOMAIN_SYNONYMS` in
  `apps/api/src/domains/ai/rag/retriever.ts`. Add retriever tests showing that
  these questions return the new section.
- **Role filtering of RAG chunks:** a student who asks about staff insights
  should learn only that the feature exists for staff. Retrieved knowledge must
  not suggest that students can open the insights page, and no knowledge chunk
  may contain student data. Demo data must never go into the RAG corpus.
- **Tools:**
  - Register the read-only tools from section 6 in
    `apps/api/src/domains/ai/tools/registry.ts`, with clear names, e.g.
    `get_insights_summary`, `get_student_recommendations` and
    `get_my_term_recommendation`.
  - Give each tool a description and an input schema, and limit it to the roles
    allowed in the access table.
  - Register a regenerate tool that only creates a pending action for
    confirmation.
  - Expose the tools over MCP (`mcp-tools.ts`) with the same role limits, and
    update the tools table in `docs/ai-mcp.md`.
- **Operation catalog:** map the new insights endpoints and their roles in
  `apps/api/src/domains/ai/tools/operation-catalog.ts`.
  `execute_chronos_operation` must not let a role reach an endpoint or scope it
  couldn't reach directly.
- **Page links:** add the insights page to
  `apps/api/src/domains/ai/page-links.ts` for staff roles only, with relevant
  keywords.
- **System prompt:** update `apps/api/src/domains/ai/system-prompt.ts` so the
  assistant:
  - states `generatedAt` and the out-of-date status whenever it uses cached
    insights;
  - offers to regenerate instead of presenting outdated data as current;
  - treats AI recommendations as advisory;
  - never reveals data from outside the user's scope.
- **Tests:** extend `registry.test.ts` and `mcp.test.ts` to cover:
  - each role's tool list;
  - scope enforcement inside each tool;
  - freshness fields in tool output;
  - that regeneration requires confirmation.

## 7. Advisory only

All AI output is labelled as AI-generated and shows the model and generation
time. It never changes records, statuses, schedules or workflows.

## 8. Demo data

Extend the existing demo seeding (`pnpm demo:init` / `pnpm demo:delete`, using
`seedTag` so the data can be removed). Use fictional names only.

- **Several past terms** of `CourseAttemptResult` records, so trends have a
  history. Include makeups.
- **Student types** covering:
  - a consistently strong student;
  - a student who entered probation and then recovered;
  - a student newly on probation;
  - a student who repeatedly fails one course;
  - a student behind on expected hours;
  - a student missing RPW/English for bachelor eligibility;
  - an on-track Normal Student;
  - a student with no results (must be skipped by the per-semester job).
- **At least two Advisors** with different assigned students, plus advising
  students with no advisor, so scope rules are visible and testable.
- **Enough students per course** for course pass/fail trends to be meaningful.
- **A current term** that has started but whose advising deadline hasn't passed,
  so the per-semester notification can be shown in a demo.
- The data must fit the existing workbook rules: valid prerequisites, offering
  seasons, hour allowances and the `XX-XXXX` student ID format.

## 9. Engineering requirements

- **Location:** API domain `apps/api/src/domains/insights/`; client page
  `apps/web/src/pages/insights/`, with a navigation entry for staff roles only.
- **API contract:** backend Zod schemas define it. Run `pnpm api:generate`; never
  hand-edit `openapi.json` or `schema.d.ts`.
- **Writes:** cache writes and notification publishing use transactions and
  conditional writes where several records change together.
- **UI:** follow the current Chronos design and the UI rules in `AGENTS.md`
  (Tailwind 4 utilities, shared styles, responsive down to 320 px, accessible
  charts with text alternatives, no decorative metric tiles).
- **Docs:** add `docs/academic-insights.md`. Don't edit `README.md`.

## Acceptance criteria

1. An Advisor cannot reach unassigned students' trends, recommendations or cached
   analysis through the page, the API, an expanded summary or the assistant.
2. A Coordinator sees all students; an Administrator sees the whole university;
   students cannot open the insights page or any staff analysis.
3. Group analysis sends only aggregates to the AI. Per-student and per-semester
   analysis send only that student's record, without their name, ID or email.
4. Staff and student recommendations never break prerequisites, offering seasons
   or hour limits.
5. Every AI conclusion cites its source metric or record fact. Every cached
   result shows its UTC generation time and model.
6. A record that changes after generation makes the cached result show as out of
   date, both on the page and in assistant answers.
7. The per-semester job sends at most one notification per student per term. It
   is idempotent on retry, skips students without data, catches up after missed
   runs only until the term's advising deadline, and survives a failure for one
   student.
8. Per-semester notifications contain no risk scores, predictions, peer comparisons or
   staff-only text.
9. Demo data shows every listed student type and can be removed with
   `pnpm demo:delete`.
10. Tests cover:
    - scope for each role;
    - expanding summaries within scope;
    - rule grounding for recommendations;
    - cache staleness;
    - the assistant's freshness disclosure;
    - idempotency of the per-semester job, its term-start trigger in Cairo time
      and the cut-off at the advising deadline.
      `pnpm check` passes.
11. The assistant answers how-to questions about insights from the updated RAG
    guide. It shows the insights page link only to staff, and lists the new
    tools only for the roles allowed to use them, both in chat and over MCP.

## Open decisions

- Administrators may regenerate analyses by default. Change this to view-only
  if the team wants Administrators to stay read-only, as they are for schedules.
- Per-semester notifications go out for Winter and Spring terms only by default.
  Add Summer if the team wants students advised for the summer term too.
