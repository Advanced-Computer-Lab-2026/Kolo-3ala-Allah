# Cross-domain code consistency review

**Scope:** Read-only audit of API route/contract boundaries, generated client types and query adapters, error mapping, schedule/accounts integration, and cross-domain maintainability in the catalogue, terms, offerings, accounts, and schedules areas. Compared the relevant Sprint 1 workflows with `.agent/requirements/requirements.md` and the domain structure with `docs/architecture.md`. No runtime, test, or configuration files were changed.

## Confirmed defects and integration gaps

### 1. Sprint 1 coordinator workflows stop at the API boundary

**Priority: high.** Two workbook workflows have server endpoints but no usable coordinator UI. The standard-group assignment route is `PUT /schedules/standard-group` (`apps/api/src/domains/schedules/routes.ts:144-165`); its input schema exists at `apps/api/src/domains/schedules/contract.ts:88-92`, but `registerSchedulesOpenApi` never registers that path (`:170-260`), so it is absent from `apps/web/src/shared/api/schema.d.ts`. A search of `apps/web/src` finds no `standard-group` or `assignStandardScheduleGroup` caller. The route and service are tested (`apps/api/src/domains/schedules/routes.test.ts:134-214`; `service.test.ts:307-540`), but these tests do not provide an operator workflow. Workbook Req30 is Sprint 1 and requires a coordinator to assign or reassign normal students to a standard group.

The same disconnect affects workbook Req11/12 (Sprint 1): `POST /accounts/advisors` and `DELETE /accounts/advisors` are contract-backed API operations (`apps/api/src/domains/accounts/routes.ts:95-133`; `contract.ts:189-206,228-245`) and have route/service tests, but client queries only expose active advisor options and student-to-advisor assignment (`apps/web/src/pages/accounts/queries.ts:65-91`). No web call or screen invokes advisor add/remove; `GET /accounts/advisors/lookup` (`routes.ts:71-89`) is also unused and absent from `accounts/contract.ts` and generated types. Req11 additionally expects the candidate's full name to display after email lookup.

**Impact:** coordinators cannot complete group assignment, or add/remove advisors, from the application. The unregistered routes also cannot be safely consumed through the generated typed API client. These are implementation gaps, not merely code-quality concerns.

**Minimal fix:** register `/api/schedules/standard-group` and `/api/accounts/advisors/lookup` in the source OpenAPI contracts, then run the repository's API type generation. Add coordinator-facing query mutations/forms for group assignment and advisor lifecycle, including candidate-name confirmation for Req11. Keep role checks server-side. Regression scenarios: coordinator assigns and reassigns a student; non-coordinator is rejected; invalid or missing group/template is reported without changing the schedule; coordinator looks up a valid advisor email, adds/removes the advisor, and sees service failures distinctly from validation failures.

### 2. Published schedule API accepts a term selector that is silently ignored

**Priority: medium.** The OpenAPI contract advertises optional `academicTermId` for both `/api/schedules/my-schedule` and `/api/schedules/my-schedule/courses/{courseCode}` (`apps/api/src/domains/schedules/contract.ts:170-207`). The client adapters accept and send that parameter (`apps/web/src/pages/schedules/queries.ts:79-86,106-119`). However, the route ignores the request on both paths: the first calls `getStudentSchedule(user)` (`apps/api/src/domains/schedules/routes.ts:70-77`), and the second calls `getRegisteredCourseDetails(user, courseCode)` (`:87-101`). `getStudentSchedule` declares `_options?: { termId?: string }` and never reads it (`apps/api/src/domains/schedules/service.ts:313-320`); `getRegisteredCourseDetails` forwards options to that no-op (`:431-445`).

**Trigger and impact:** an API consumer sends an `academicTermId` and expects that term's registered schedule, but receives the current schedule. The current `SchedulePage` calls `useMySchedule()` with no argument (`apps/web/src/pages/schedules/SchedulePage.tsx:129`), so this is presently a contract mismatch and latent client bug rather than a currently selectable UI path.

**Minimal fix:** either implement the term selector end-to-end (map `academicTermId` to the service's term option and select the matching schedule) or remove the unused parameter from the OpenAPI schema and both query adapters if the product intentionally exposes only the current schedule. Add a route/service regression with two terms and verify both the list and course-details endpoints return the requested term.

### 3. Advisor routes convert unexpected service failures into client errors

**Priority: medium.** `GET /accounts/advisors/lookup`, `POST /accounts/advisors`, and `DELETE /accounts/advisors` catch every thrown value and return HTTP 400 (`apps/api/src/domains/accounts/routes.ts:81-88,105-112,125-132`). The service calls include database/auth-adapter operations (`apps/api/src/domains/accounts/advisor-service.ts:41,59-60,70-72,90-91,101`), so an adapter outage or unexpected exception is also labelled invalid client input. The account OpenAPI error set declares a 500 response (`apps/api/src/domains/accounts/contract-responses.ts:5-14`). The terms routes demonstrate the project pattern of translating known domain errors and rethrowing unknown exceptions (`apps/api/src/domains/terms/routes.ts:54-81`).

**Impact:** callers receive misleading 400 responses for server failures, making retry and incident diagnosis unreliable and contradicting the documented response contract.

**Minimal fix:** use typed advisor-domain errors for expected lookup/already-advisor/not-advisor cases; map those to documented client statuses and rethrow unknown errors to the shared error handler. Add route tests asserting a known domain error stays a client response while a simulated persistence exception produces the normal 500 response.

## Maintainability and consistency improvements

### Large page modules mix workflow state, forms, and presentation

`apps/web/src/pages/courses/CoursesPage.tsx` is 906 lines and owns list filtering, create/edit state and form, details, and delete confirmation. `apps/web/src/pages/offerings/OfferingsPage.tsx` is 859 lines and owns term listing, capacity summaries, details/edit state, publication and deletion flows; the create form alone is already separated in `components/CreateOfferingForm.tsx`. `apps/web/src/pages/accounts/components/StudentDetailsDrawer.tsx` is 414 lines and combines student details with advisor assignment, while `apps/web/src/pages/schedules/StandardScheduleTemplatesPage.tsx` is 265 lines and coordinates template CRUD.

These are not standalone correctness defects, but their mixed state and UI concerns make narrow interaction coverage and future changes harder. When those areas next change, extract page-local forms/details and small hooks with their own interaction tests. Keep extracted pieces in the owning domain until another page actually reuses them; avoid a broad shared-component rewrite.

The service layer has a similar concentration: `apps/api/src/domains/offerings/service.ts` is 735 lines and combines response mapping (`:90-208`), conflict/schedule validation (`:210-459`), CRUD/publication (`:466-623`), and create/preference lookup (`:624-735`). `courses/service.ts` is 357 lines, while `terms/service.ts` is 151. The offering responsibilities are all domain-related, but their size makes it difficult to review which validation every mutation must share. On the next substantive change, split only the stable policy helpers (for example, resource conflicts and schedule-reference checks) into domain-local modules and keep service entry points thin; add focused tests at the extracted boundary rather than moving code merely to reduce a line count.

The transactional wrappers in `apps/api/src/domains/courses/mutation.ts:1-31` and `apps/api/src/domains/offerings/mutation.ts:1-32` also duplicate the same mutation-document upsert, duplicate-key handling, transaction, and version increment. Their lock identities and callback policies are intentionally different (one catalogue-wide, one per term), so any future consolidation should take the lock key explicitly and retain both concurrency tests; otherwise, the small duplication is safer than introducing a generic mutation framework.

### Schedule error handling bypasses the generated error type

`apps/api/src/domains/schedules/routes.ts:78,107` uses `catch (error: any)` even though it only needs to check `DraftNotReadyError` before rethrowing. The paired client casts the generated API error to `any` to read `message` and `code` (`apps/web/src/pages/schedules/queries.ts:88-96`). This weakens the route/client boundary and makes response-shape drift invisible to TypeScript. Use `unknown` and narrow with `instanceof` / a small typed error-response guard; add a test for a non-draft 403 payload and one for the known draft-not-ready error. This is maintainability work; the existing draft-not-ready behavior is covered.

### Requirement identifiers appear as user-facing content

Course form and delete UI display “Requirement 18/20/21” (`apps/web/src/pages/courses/CoursesPage.tsx:279,287,874`), and the Wallet page displays “Requirement 89” (`apps/web/src/pages/finance/WalletPage.tsx:34`). These workbook traceability labels are implementation metadata and provide no user task context. Remove the labels from rendered UI while retaining source comments or test names where traceability is useful. A shallow render/text regression can assert the page shows the task title and no requirement number.

## Sprint 1 boundary coverage snapshot

| Requirement                                                   | Sprint                       | Server / contract status                                                                         | Client and tests                                                                  | Review result                                         |
| ------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 11: Add advisor by GUC email and display name                 | 1                            | Lookup and add routes exist; add is in OpenAPI, lookup is not.                                   | API route/service tests exist; no client lookup/add adapter or coordinator UI.    | Partial; workflow not reachable in app.               |
| 12: Remove advisor by GUC email                               | 1                            | Delete route and OpenAPI contract exist.                                                         | API route/service/notification tests exist; no client mutation or coordinator UI. | Partial; workflow not reachable in app.               |
| 30: Assign/reassign normal student to standard schedule group | 1                            | Route, schema, service, role guard, and route/service tests exist; route is absent from OpenAPI. | No generated path, query mutation, or client assignment screen.                   | Partial; coordinator cannot use the feature in app.   |
| Current student schedule, term selector                       | Contracted as optional query | OpenAPI declares `academicTermId`, implementation ignores it.                                    | Adapter sends the optional value; current page does not supply one.               | Contract drift; latent until a caller selects a term. |

## Reviewed inventory

**Instructions and product references:** `AGENTS.md`, `docs/architecture.md`, `.agent/requirements/requirements.md` (all four extracted workbook sheets, including Req11, Req12, Req30 and sprint assignments), `.agent/prototypes/DESIGN.md`, `.agent/prototypes/timetable.html`, `.agent/prototypes/roster.html`, and `.agent/prototypes/catalogue.html`.

**API route/contract/client-generation boundary:** `apps/api/src/openapi.ts`; `apps/api/src/domains/accounts/{routes.ts,contract.ts,contract-responses.ts,advisor-service.ts,advisor-assignment-service.ts}`; `apps/api/src/domains/schedules/{routes.ts,contract.ts,calendar-contract.ts,service.ts}`; `apps/api/src/domains/{terms,courses,offerings}/{routes.ts,contract.ts}`; `apps/web/src/shared/api/{client.ts,schema.d.ts}`. Compared route declarations with source contract paths and looked up affected operations in generated client types.

**Client adapters and pages inspected:** `apps/web/src/pages/{accounts,terms,courses,offerings,schedules}/queries.ts`; `Accounts` roster/drawer pages, `CoursesPage.tsx`, `TermsPage.tsx`, `OfferingsPage.tsx`, `CreateOfferingForm.tsx`, `SchedulePage.tsx`, `StandardScheduleTemplatesPage.tsx`, and `WalletPage.tsx` for the surfaced UI text.

**Tests checked for affected paths:** accounts route/service/notification and advisor-assignment tests; schedule route/service tests; corresponding query/helper/UI tests. In particular, `routes.test.ts` verifies standard-group assignment and authorization, but no web test or caller exists. Advisor add/remove route tests exist, but the missing coordinator UI has no client interaction coverage. No tests were run for this review; the parent reported the full baseline `pnpm check` passed 932 tests, with 57 MongoDB integration tests skipped because `MONGODB_TEST_URI` and a Docker Linux engine were unavailable.
