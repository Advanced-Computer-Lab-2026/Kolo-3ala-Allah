# Shared application review

Review date: 11 October 2026 (Africa/Cairo). Baseline: `9eb98553e403fe7279ca0a55c45bd28cf10e9215`, clean `main` checkout. This is stage 1; recommendations below have not been implemented.

## Confirmed defects

### APP-01 — P2: Mobile navigation exceeds the viewport

**Evidence:** `apps/web/src/app/WorkspaceLayout.tsx:61-153` renders a fixed, centered, single-row navigation bar with no wrapping, viewport maximum, overflow scrolling, or compact menu. `apps/web/src/app/DockLink.tsx:17` gives each link a minimum mobile width of 82px; the separate Schedule link at `WorkspaceLayout.tsx:85` retains an 84px minimum.

**Trigger:** sign in as an advising student on a 320px or 375px viewport. Seven links are rendered: Home, Timetable, Schedule, Wallet, History, Transcript, Preferences. Their minimum combined width is `6 × 82 + 84 + 6 × 8 + 16 = 640px`, including gaps and padding and excluding the border. Administrators receive six links, with a minimum width of 548px. Normal students and coordinators receive four links, also wider than a 320px viewport.

**Impact:** centered navigation extends beyond both edges, placing destinations outside the visible viewport. This undermines the prototype's responsive navigation and workbook NFR navigation/efficiency. Evidence is a layout calculation from complete static utility classes, not a browser screenshot.

**Minimal fix:** retain the prototype styling with a viewport-constrained dock and reachable overflow, or a compact menu appropriate to the number of role destinations. Reuse `DockLink` for Schedule. **Verification:** render all five roles at 320px, 375px and desktop widths; every destination must be reachable by pointer and keyboard and the page must not gain unintended horizontal overflow.

### APP-02 — P2: Malformed JSON is reported as server unavailability

**Evidence:** `apps/api/src/app.ts:125-126` installs JSON parsing; its global error handler at `:152-164` preserves status 413 only and returns 500 for all other errors.

**Reproduction:** ran the existing built `createApp` in a temporary loopback server without a database. `POST /api/courses` with `Content-Type: application/json` and body `{` returned `500` and `{ "message": "The service is unavailable. Please try again." }`. The parser rejects the request before authentication or a domain service executes.

**Impact:** an invalid request is classified as an infrastructure failure, contradicting domain routes' normal 400 validation behavior and encouraging an ineffective retry.

**Minimal fix:** recognize the parser's malformed-body error and return a sanitized 400 JSON response. Retain 413 handling and keep unexpected server exceptions at 500. **Regression:** malformed JSON returns 400; oversized JSON returns 413; an unexpected service exception still returns 500 without leaking internals.

## Maintenance and consistency findings

### APP-08 — P1 completeness gap: Coordinator actions lack client workflows

**Evidence:** account routes implement advisor lookup/add/remove (`apps/api/src/domains/accounts/routes.ts:72-133`), and schedules expose `PUT /api/schedules/standard-group` (`schedules/routes.ts:144-168`). A search of all handwritten web source found no calls to advisor lookup/add/remove or standard-group assignment. `pages/accounts/queries.ts` supplies advisor options and student-to-advisor reassignment only. `StandardScheduleTemplatesPage.tsx` creates/edits templates and announces “Ready for group assignment”, but does not offer the assignment operation.

**Impact:** requirements 11, 12 and 30 are Sprint 1, but a Coordinator cannot complete these tasks through the application. This is missing client integration in addition to the independent backend assignment/lifecycle defects. Requirement 58 has a separate missing staff-preferences read path documented in report 03.

**Recommendation:** expose small coordinator workflows for advisor management and normal-student group assignment using generated API types. First repair the backend consistency defects and register the assignment contract. Add meaningful joined journey tests showing the coordinator action and subsequent student's visible processed schedule; cover unauthorized callers and absent resources. Do not label an endpoint-only implementation as a complete product workflow.

### APP-03 — P2: Persistence boundaries are bypassed across domains

`docs/architecture.md:43-45` permits another domain's public service/contract and explicitly excludes private model access. Examples include `advising/academic-history-service.ts:2-5`, `advising/service.ts:17-18`, `offerings/service.ts:3`, `requests/service.ts:8`, and `transcripts/service.ts:4`. These import another domain's models or private mappers directly. Shared policy changes consequently need to find every independent reader/writer. The draft/current-course inconsistency in report 03 illustrates the practical cost.

**Recommendation:** add small public lookups/operations to the owning domains, with caller context and transaction session where relevant; migrate consumers when fixing the associated behavior. Preserve transaction scope. Do not build an abstract repository framework solely for cleanup. Verify the architecture rule with an import scan and existing behavioral tests.

### APP-04 — P3: Domain error and dependency conventions vary

Accounts advisor routes map every caught exception to 400 (`accounts/routes.ts:102-106,114-132`), while other domains discriminate typed errors and pass unexpected failures to the global handler. `createApp` has a large, partly duplicated services object (`app.ts:60-106`) and router-specific dependency shapes vary between factory services and individually injected functions. Repeated validation/origin/error mapping also appears in course and offering routes.

**Recommendation:** consistently distinguish expected domain errors from unexpected failures; define each router's service interface at its owning domain and reference that interface from the composition root. Share only genuinely identical response/origin helpers, retaining readable task-specific route handlers. These are maintainability observations; no generic service abstraction is required.

### APP-05 — P3: Implementation identifiers leak into product copy

`WalletPage.tsx:34` displays “Requirement 89”; `CoursesPage.tsx:287,874` displays other workbook numbers as UI headings. The identifiers are useful in tests and documentation but give users no help completing the task.

**Recommendation:** replace visible identifiers with task labels such as “Wallet”, “Add course”, “Edit course”, and “Delete course”; preserve requirement traceability in tests/reports. Check the affected screens visually after the change.

### APP-06 — P3: Shared UI is bypassed for equivalent elements

The Schedule navigation item in `WorkspaceLayout.tsx:82-90` duplicates `DockLink` but omits its mobile widths/padding and active shadow. Loading/error handling in `TodayScheduleCard.tsx:42-62` repeats shared `QueryState`; page-level date formatting also repeats Cairo formatters in `labels.ts`, wallet and transcript UI. Some differences are legitimate, so consolidate only when behavior and accessibility match.

**Recommendation:** reuse `DockLink`; expose a small shared date formatter with explicit display options if multiple callers need it; prefer `QueryState` where its presentation is suitable. Preserve schedule-specific availability messages.

### APP-07 — P3: Application pages eagerly load together

`apps/web/src/app/App.tsx:1-25` statically imports every page. The baseline production build produces a 564.94kB minified JavaScript entry (150.25kB gzip) and reports the 500kB chunk warning; the symbols font is 970.19kB. This is a measured build warning, not evidence of a failed feature or a timing benchmark.

**Recommendation:** use route-level lazy loading when improving client startup; evaluate a smaller subset of the symbols font or existing SVG icons. Measure loading behavior before and after. Avoid treating warning suppression as a performance fix.

## Positive evidence and test limits

The shared typed API client includes credentials and handles 401 navigation. Successful logout cancels queries and clears cached account data. Existing Cairo tests cover summer/winter day boundaries without mutating the input session list. Shared message state deduplicates repeated text and bounds the queue. Shared utility classes are complete static strings; `style.css` contains theme/base styles and an animation. `pages/accounts/auth.css` contains a permitted font declaration, not prohibited page-specific layout CSS.

`pnpm check` passed formatting, lint, generated-contract type checking, 932 executed tests and both builds. The 57 skipped database tests prevent claiming persistence/concurrency verification. No live UI/browser journey was run. Existing client tests do not exercise the application shell's role navigation at mobile sizes or the full login-to-feature journeys.

## Reviewed files

In addition to the linked domain evidence, reviewed all source in `apps/web/src/app/` (`App.tsx`, `WorkspaceLayout.tsx`, `DockLink.tsx`); `main.tsx`, `style.css`, `shared/assets/fonts.css`; all `shared/ui/` components/helpers and `messages.test.ts`; `shared/api/client.ts`, `accounts.ts`, `notifications.ts`, `finance.ts`; `pages/home/HomePage.tsx`, `today.ts`, `today.test.ts`, `components/TodayScheduleCard.tsx`; `pages/finance/WalletPage.tsx`; account session/logout/auth mutation/query files; API `app.ts`, `server.ts`, `openapi.ts`, generator, `system/routes.ts`, `system/contract.ts`, infrastructure database/auth middleware/origin helpers; root/app package and TypeScript configs, workspace config, README, architecture docs, prototype design guide and layout CSS. Generated OpenAPI and schema output were regenerated by the required check, not edited manually. Assets and dependency internals were not subjected to a source-code review.
