> Historical audit at `ae3f587`. Source links refer to that baseline; current UI and screenshots were redesigned afterward. See [implementation](../ui-improvements.md).

# Chronos UI/UX audit

**28 October 2026 · Baseline `ae3f587aa70a044ea1e0a77ad71aec29aee13e87` · Findings only**

The most consequential problems are contradictory schedule-finality messaging and incomplete keyboard behavior in course modals. Staff also encounter technical identifiers in a routine template-editing task, and mobile roster selection opens details far below the visible result. The visual system is broadly consistent; the strongest case for change concerns task clarity, accessible interaction, and dense mobile navigation rather than replacing the entire palette.

## Review basis and confidence

- Fetched `origin/main` and fast-forwarded the clean local `main` from `fe43599` to `ae3f587`, nine commits. Latest fetched commit: **Merge pull request #47**, authored 15 October 2026. No branch or commit was created.
- Used **three GPT-6 Luna reviewers** in parallel for shared visuals/accessibility, student/authentication journeys, and staff workflows. The lead reviewer reconciled duplicates, checked current source, and performed live browser verification. Specialist working papers: [visual/accessibility](visual-accessibility.md), [student workflows](student-workflows.md), [staff workflows](staff-workflows.md). This consolidated report takes precedence over preliminary confidence/severity labels in those papers.
- Requirements: all four sheets in the [workbook transcription](../../.agent/requirements/requirements.md). The running application and eight [existing screenshots](../../README.md#screenshots) were used as design evidence, not retired prototypes.
- Live environment: Windows, Node.js **22.23.1**, installed dependencies, Vite **8.3.1**, MongoDB **8.3** replica set, Brave; new fictional audit database on localhost port 27019, web port 5174, API port 4000. Existing application databases were not used. Docker was unavailable; the installed MongoDB binary provided the isolated replica set. This is an audit environment, not validation against the README's Node 24 requirement.
- Browser coverage: sign-in, advising-student home, registered schedule and wallet; administrator home, course catalogue, course details, course-create form, roster and selection. Phone viewport **390 × 844**; desktop **1440 × 1000**. Other routes received source/test-source review and existing screenshot inspection. This is a broad expert review, not an exhaustive user study or WCAG certification.
- **Live** means reproduced or measured in this run; **Source** means implementation evidence with runtime behavior still to verify; **Heuristic** means a reasoned design improvement, not a functional failure.
- Priority: **P1** first repair batch because it can mislead an academic decision or break an essential interaction; **P2** meaningful usability/accessibility problem; **P3** polish or safeguard to validate with users. Totals: **22 consolidated findings: 2 P1, 10 P2, 10 P3**. Shared issues appearing in multiple working papers are counted once.

## Principles researched

The audit uses the following sources, accessed 28 October 2026. Recommendations are applications of these principles to Chronos; they are not claims that the sources evaluated this application.

| Reference                                                                                                                   | How it informs this report                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jakob Nielsen / Nielsen Norman Group, [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Accurate status, familiar terminology, recovery, consistency, recognition, and error prevention. These are heuristics, not pass/fail accessibility rules. |
| W3C, [Contrast (Minimum), SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)                      | Normal text needs 4.5:1 contrast; large text has a 3:1 threshold, with defined exceptions.                                                                |
| W3C, [Non-text Contrast, SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)                     | Meaningful author-styled component/state cues need 3:1 contrast against adjacent colors.                                                                  |
| W3C, [Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)                                         | Initial focus, contained Tab navigation, Escape, background inertness, and focus restoration. APG is implementation guidance.                             |
| W3C, [Reflow, SC 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)                                           | Review at 320 CSS px; genuine two-dimensional tables/calendars have exceptions. Horizontal tables are not automatically violations.                       |
| W3C, [Target Size (Minimum), SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)                | 24 × 24 CSS px, with spacing and other exceptions. Small controls were not automatically classified as failures.                                          |
| W3C, [Page Titled, SC 2.4.2](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html)                                  | Route-specific titles help distinguish views in a single-page application.                                                                                |
| W3C, [Animation from Interactions, SC 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)  | Motion preferences and nonessential interaction animation. This criterion is **AAA**; the motion recommendation below is not reported as an AA failure.   |

## Prioritized inventory

| ID    | Priority / evidence             | Issue                                                    | Affected surface                   |
| ----- | ------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| UX-01 | P1 · Live + Source              | Review-ready schedule says “Processed & validated”       | Advising Student, `/schedule`      |
| UX-02 | P1 · Live + Source              | Modal keyboard focus reaches the background              | Administrator, `/courses`          |
| UX-03 | P2 · Source                     | Template editing asks for slot IDs and revisions         | Coordinator, `/schedule-templates` |
| UX-04 | P2 · Live + Source              | Selected student opens far below mobile roster           | Staff, `/roster`                   |
| UX-05 | P2 · Live + Source              | Course choices lack programmatic selection state         | Administrator, course form         |
| UX-06 | P2 · Source / calculation       | Custom focus rings have weak contrast                    | Auth and course actions            |
| UX-07 | P2 · Live DOM + Source          | Interactive roster rows replace native row semantics     | Staff, `/roster`                   |
| UX-08 | P2 · Live + Source              | Term badge exposes an internal ID                        | Students, `/schedule`              |
| UX-09 | P2 · Source                     | Important query errors offer no local Retry              | Roster, advisees, academic history |
| UX-10 | P2 · Live style + calculation   | “Unassigned” / “None” roster text is too faint           | Staff, `/roster`                   |
| UX-11 | P2 · Live + Source              | Distinct routes all retain the title “Chronos”           | Shared application                 |
| UX-12 | P3 · Live + Heuristic           | Seven-item mobile dock hides secondary routes            | Shared navigation                  |
| UX-13 | P3 · Source + existing captures | Essential timetable metadata is 9–10 px                  | Weekly timetable                   |
| UX-14 | P3 · Live + Heuristic           | Wallet clips transaction context on phones               | Advising Student, `/wallet`        |
| UX-15 | P3 · Source                     | Reduced-motion treatment differs across components       | Student details animation          |
| UX-16 | P3 · Source + Heuristic         | Advisor removal has no review step                       | Coordinator, advisor management    |
| UX-17 | P3 · Source + Heuristic         | Terminal swap withdrawal has no review step              | Normal Student, `/requests`        |
| UX-18 | P3 · Live + Heuristic           | Prerequisite selection is a long code-only chip wall     | Administrator, course form         |
| UX-19 | P3 · Live DOM + Heuristic       | Repeated course actions omit the target name             | Administrator, catalogue           |
| UX-20 | P3 · Source                     | Offering validation does not lead to the bad field       | Administrator, create offering     |
| UX-21 | P3 · Source                     | “Blocking / Next Step” promises more than the cell shows | Staff roster                       |
| UX-22 | P2 · Live + Source              | Route changes leave keyboard focus in the dock           | Shared navigation                  |

## Findings and acceptance checks

### UX-01 — Review-ready is incorrectly described as finalized

**Req 31–34 · P1 · Live.** The fictional advising student's home correctly says the schedule is not final. Opening `/schedule` shows **Ready For Student Review** and **Processed & validated** together. The same page calls the allocation **Standard Cohort** despite this being an advising draft. Supporting text is hardcoded in [SchedulePage.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/schedules/SchedulePage.tsx#L221), including the processed description at line 246.

**Effect:** A student can mistake work awaiting review for the schedule on which to rely. **Fix:** Derive finality and allocation language from workflow state and student type. **Accept when:** Review-ready explicitly says non-final, processed alone says processed, and normal/advising allocation labels agree with the data. Check both student types and every visible workflow state.

![Advising schedule showing a review-ready status and processed wording together](evidence/02-schedule-status-desktop.jpg)

Captured 28 October 2026, `/schedule`, fictional Advising Student, Req 31–34. Requested CSS viewport: 1440 × 1000; returned image: 1425 × 990 pixels. The evidence manifest records actual image dimensions.

### UX-02 — Course modals claim modality without containing focus

**Req 18–21 · P1 · Live for details; Source for delete.** Open the first course's details with its button. Focus remains on the underlying **View course details** trigger. Focus the modal's Close button and press Tab: focus moves to the underlying **Home** dock link while the modal remains open. [CourseDetailsDialog.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/components/CourseDetailsDialog.tsx#L22) declares `aria-modal` but does not contain focus or make the background inert. The delete confirmation has the same missing focus primitive in [CoursesPage.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/CoursesPage.tsx#L390).

**Correction to a preliminary hypothesis:** Escape **does close course details**, through the parent handler at [CoursesPage.tsx:76](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/CoursesPage.tsx#L76). That handler does not close `coursePendingDeletion`; delete Escape remains source-based and was not exercised. No deletion was submitted.

**Effect:** Keyboard users can interact with content hidden behind an apparently modal overlay. **Fix:** Use one tested modal primitive or native dialog with initial focus, containment, Escape, and restoration. **Accept when:** Both dialogs announce their title, move focus inside, keep repeated Tab/Shift+Tab inside, close on Escape, restore focus, and prevent background activation.

### UX-03 — Template editing requires internal implementation knowledge

**Req 29 · P2 · Source.** [StandardScheduleTemplatesPage.tsx:245](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/schedules/StandardScheduleTemplatesPage.tsx#L245) exposes editable course code, offering revision, and comma-separated slot IDs. Creation already has readable offering/group selection in [CreateStandardTemplateForm.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/schedules/components/CreateStandardTemplateForm.tsx#L215).

**Effect:** Routine edits require memorizing or obtaining technical IDs; mistakes produce avoidable rejection or wrong selections. **Fix:** Reuse the creation selectors and derive identifiers. **Accept when:** A coordinator edits an assignment by course/group, sees its day/time/room summary, and never types a slot ID or revision. Validate stale data with an actionable refresh message.

### UX-04 — Mobile roster selection does not reveal the selected details

**Req 6–9, 50–53 · P2 · Live.** At 390 × 844 with 12 fictional students, keyboard-selecting the first result leaves focus on the row. The details panel starts about **1,486–1,493 px below the viewport top**, depending on settled layout; its close button is around 1,518 px. Nothing scrolls or focuses it into view. Layout stacks the inspector after the complete table until `xl`: [RosterPage.tsx:366](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/RosterPage.tsx#L366). The panel has a labeled close button but no region/dialog focus management: [StudentDetailsDrawer.tsx:66](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/StudentDetailsDrawer.tsx#L66).

**Effect:** Selection looks ineffective; staff must find the details after all results. **Fix:** Use a focused narrow-screen detail view/dialog or reveal an appropriately labeled inline region. Do not add modal semantics to a wide-screen nonmodal inspector without implementing that behavior. **Accept when:** Selection immediately reveals the selected student's name and controls at 320–1024 px, announces the change, and close returns to the result.

### UX-05 — Course selection state is visual but lacks correct control semantics

**Req 18–20 · P2 · Live DOM.** The create form exposes course type, majors, seasons, semesters, and prerequisites as ordinary buttons. The selected **✓ CS** control has no `aria-pressed`; type/semester choices similarly lack radio/checkbox state. Some check marks enter accessible names, but they do not replace selection semantics. See [CourseForm.tsx:167](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/components/CourseForm.tsx#L167).

**Effect:** Assistive technology cannot consistently report what will be saved. **Fix:** Labeled native checkbox/radio groups or correctly grouped toggle controls. **Accept when:** Each group has a name, choices announce selected/unselected state, keyboard operation matches the chosen pattern, and empty required groups report associated errors. This was DOM inspection, not an end-to-end screen-reader test.

### UX-06 — Focus styling is weaker than the shared theme

**Cross-cutting · P2 · Source/calculation.** Auth input outlines use 40% accent in [auth-styles.ts:1](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/auth-styles.ts#L1); course Edit and catalogue action rings use 15% black ([CourseDetailsDialog.tsx:49](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/components/CourseDetailsDialog.tsx#L49), [CoursesPage.tsx:359](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/CoursesPage.tsx#L359)). Estimated on representative pale surfaces, the former is **1.71–1.79:1**, the latter **about 1.41:1 on white**. These override the solid global focus treatment.

**Effect:** Sighted keyboard users can lose the active control. **Fix:** Reuse a solid, sufficiently contrasting focus style. **Accept when:** Rendered state cues are clearly distinguishable and at least 3:1 against adjacent surfaces. Calculations composite translucent sRGB colors before WCAG luminance conversion; gradients, anti-aliasing, and overlapping rings still require rendered-state verification. See the [working paper](visual-accessibility.md#color-and-contrast-spot-checks).

### UX-07 — Roster row semantics are replaced by buttons

**Req 6–9 · P2 · Live DOM.** [StudentRosterTable.tsx:30](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/StudentRosterTable.tsx#L30) gives each `tr` `role="button"` and `aria-selected`, retaining `td` children. The live snapshot exposes a header row followed by buttons containing cells. `aria-selected` is not the appropriate selected-state property for a button. The row also removes the outline and uses a pale focus fill.

**Effect:** Table relationships and selection are less reliable for assistive navigation; focus and selection are hard to distinguish. **Fix:** Preserve rows/cells and use a named link/button in a cell; use a full grid pattern only if necessary. **Accept when:** Headers remain associated with cells, a named student action is reachable, and focus has a distinct visible treatment. Verify with an actual screen reader before claiming conformance.

### UX-08 — Term context is an opaque identifier

**Req 31–34 · P2 · Live.** The schedule badge reads **Term: c31000000000000000000001**, from [SchedulePage.tsx:152](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/schedules/SchedulePage.tsx#L152). The timetable's [summary card](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/schedules/components/ScheduleSummaryCard.tsx#L22) already uses readable term context.

**Effect:** Students cannot identify the academic period from the badge. **Fix:** Provide term name and academic year through the existing domain contract/data flow. **Accept when:** The view says a recognizable term/year and agrees with the timetable; an ID is never its sole label.

### UX-09 — Several failure states stop at an error message

**Req 6–9, 50–54 · P2 · Source.** [RosterPage.tsx:361](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/RosterPage.tsx#L361), [AdvisingStudentsPage.tsx:240](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/advising/AdvisingStudentsPage.tsx#L240), and [AcademicHistoryPage.tsx:32](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/advising/AcademicHistoryPage.tsx#L32) expose no local Retry after query failure. Other pages use a reusable actionable query state. React Query may retry/refetch automatically under some conditions; this finding concerns user-initiated recovery after a displayed failure.

**Effect:** Users may reload and lose filter context. **Fix:** Retry the same query parameters in place. **Accept when:** Each error has an accessible retry, retains search/filters/student, and restores content after recovery. Network failures were not deliberately injected in the live audit.

### UX-10 — Faint roster placeholders carry useful information

**Req 6 · P2 · Live style/calculation.** “Unassigned” and “None” use `text-neutral-400` in [StudentRosterTable.tsx:86](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/StudentRosterTable.tsx#L86). Live computed text color is achromatic `oklch(0.708 0 none)` at 14 px. Its contrast is approximately **2.59:1 even against pure white**; pale panel backings reduce it further. For the achromatic color, relative luminance is approximately `0.708³`; the white contrast is `1.05 / (0.708³ + 0.05)`.

**Effect:** Whether a student has an advisor or blocking step is difficult to read. **Fix:** Use a verified muted text token and keep secondary hierarchy through size/weight/spacing. **Accept when:** Both strings meet 4.5:1 on every actual row state. These are meaningful record values, not disabled controls or decoration.

### UX-11 — Browser titles do not identify the current view

**Cross-cutting · P2 · Live.** Home, schedule, wallet, courses, and roster all retained **Chronos**. [index.html:9](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/index.html#L9) sets the title; [App.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/app/App.tsx) does not update it per route.

**Effect:** Tabs/history and assistive navigation cannot distinguish views by title. **Fix:** Set descriptive titles, e.g. “Student roster | Chronos.” **Accept when:** Each distinct route updates its title on navigation, including auth, print, error, and student-specific staff views, without exposing private identifiers unnecessarily. This is a specific page-title concern, not an overall WCAG verdict.

### UX-12 — The mobile dock is crowded and relies on horizontal discovery

**Cross-cutting · P3 · Live heuristic.** At 390 px the advising-student dock has **356 px client width and 638 px scroll width**. Home, Timetable, Schedule, and part of Wallet appear first; History, Transcript, and Preferences start offscreen. [WorkspaceLayout.tsx:61](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/app/WorkspaceLayout.tsx#L61) and [DockLink.tsx:17](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/app/DockLink.tsx#L17) define this pattern.

**Important qualification:** Brave visibly displays a horizontal scrollbar. This is not “no cue,” nor an inaccessible-route claim. **Effect:** Secondary destinations are less obvious, and duplicate calendar/book icons increase label dependence. **Fix:** Test a clearly labeled More destination or explicit continuation cue with users; keep common tasks and current location apparent. **Accept when:** At 320–390 px every role's routes are discoverable without guessing and keyboard focus scrolls fully into view. Navigation changes need design approval, not automatic implementation from this report.

![Mobile advising-student home with only the first part of the dock visible](evidence/01-student-home-mobile.jpg)

Captured 28 October 2026, `/`, fictional Advising Student, shared navigation and Req 4–5/31. Requested CSS viewport: 390 × 844; returned image: 375 × 812 pixels.

### UX-13 — Timetable details use unusually small text

**Req 31–33, 49 · P3 · Source/existing captures.** [SessionCard.tsx:21](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/shared/ui/SessionCard.tsx#L21) uses 9 px category and 10 px time/location/instructor metadata. The existing timetable captures show the dense grid.

**Effect:** Students repeatedly scan the smallest text for actionable details. **Fix:** Prefer around 12 px for essentials, progressive disclosure for secondary information, and the existing Day list on narrow screens. **Accept when:** Time/place remain readable at default size and 200% text enlargement with no lost details; grid and list stay equivalent. WCAG does not prescribe a universal minimum font size; this is a readability recommendation.

### UX-14 — Wallet requires lateral scrolling to understand a transaction

**Req 89 · P3 · Live heuristic.** At 390 px the table is **760 px** wide inside a **341 px** container. Related record and Resulting balance are offscreen. [WalletPage.tsx:78](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/finance/WalletPage.tsx#L78) has overflow but no explicit table-scroll instruction or phone card alternative.

**Effect:** A student may read an amount without its explanation or resulting balance. **Fix:** Add an explicit scroll cue or responsive transaction cards; preserve amount/context association. **Accept when:** All fields are discoverable at 320–390 px and related values remain easy to associate. A genuine table may legitimately scroll under WCAG reflow exceptions.

![Mobile wallet with transaction context and resulting balance beyond the right edge](evidence/03-wallet-mobile.jpg)

Captured 28 October 2026, `/wallet`, fictional Advising Student, Req 89. Requested CSS viewport: 390 × 844; returned image: 375 × 812 pixels. All monetary entries are synthetic demo data.

### UX-15 — Reduced-motion support is inconsistent

**Cross-cutting · P3 · Source.** The details panel always uses `message-enter` and an infinite pulsing marker in [StudentDetailsDrawer.tsx:69](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/StudentDetailsDrawer.tsx#L69). Toasts already apply `motion-reduce:animate-none` in [MessageCenter.tsx:28](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/shared/ui/MessageCenter.tsx#L28). Normal-motion computed names were `message-enter` and `pulse`; reduced-motion emulation was not run.

**Effect:** Nonessential movement remains in a frequently used inspector. **Fix:** Use the existing motion preference convention and a static selection indicator. **Accept when:** Reduced-motion mode removes entrance motion and pulse while retaining selection clarity. No AA failure is inferred from the AAA interaction-motion criterion.

### UX-16 — Advisor removal deserves a target-specific review step

**Req 12 · P3 · Source heuristic.** [AdvisorManagementPage.tsx:38](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/AdvisorManagementPage.tsx#L38) immediately mutates on Remove; there is no confirmation or undo. History preservation is already explained.

**Effect:** An accidental click removes advising-system membership. **Fix:** Consider a concise confirmation naming the advisor and consequence, or a reliable recovery action where domain rules allow it. **Accept if adopted:** Cancel sends no mutation, confirmation names the target, and resulting state is announced. This is a safeguard recommendation; removal itself is authorized behavior and may be recoverable by re-adding the advisor. No live removal was performed.

### UX-17 — Swap withdrawal deserves a target-specific review step

**Req 39 · P3 · Source heuristic.** [RequestsPage.tsx:611](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/requests/RequestsPage.tsx#L611) sends Withdraw immediately for an open request.

**Effect:** A stray click terminally withdraws that request. **Fix:** Consider a confirmation naming the destination/request, or undo only if compatible with workflow rules. **Accept if adopted:** Cancel leaves it Open; confirm withdraws once with accessible feedback. The requirement does not mandate confirmation; this is not a functional or WCAG failure. No live withdrawal was submitted.

### UX-18 — Prerequisites are a dense code-only chooser

**Req 18–20 · P3 · Live heuristic.** With 75 seeded courses, [CourseForm.tsx:284](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/components/CourseForm.tsx#L284) renders a scrollable chip wall capped at 9 rem. Codes are visible; full names exist only as `title` hover text. There is no local prerequisite search.

**Effect:** Staff must recall codes and scan many choices, especially on touch or keyboard. **Fix:** Search by code/name, show full names in results, and keep a selected summary. **Accept when:** A staff member can find a prerequisite by name or code without hovering, inspect chosen courses, and remove one directly. Keep this proportional to catalogue size.

### UX-19 — Course action names are repeated without identifying the course

**Req 19–21 · P3 · Live DOM heuristic.** All 75 cards expose identical **View course details** and **Delete course** button names in [CoursesPage.tsx:350](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/courses/CoursesPage.tsx#L350). The surrounding article has a course heading, but an actions list or voice command sees repeated targets.

**Effect:** Users navigating by controls must recover surrounding context. **Fix:** Include the course code in each accessible name while keeping concise visible labels. **Accept when:** Button lists identify the course, visible label text remains part of the accessible name, and confirmation repeats the same target. Context exists, so no automatic link-purpose violation is asserted.

### UX-20 — Offering errors do not lead directly to the invalid field

**Req 22–23, 25–27 · P3 · Source.** Custom validation in [CreateOfferingForm.tsx:56](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/offerings/components/CreateOfferingForm.tsx#L56) reports through a toast; the [validator](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/offerings/offering-form.ts#L98) identifies a row number but does not associate the error with a control or focus it.

**Effect:** Staff must search a complex repeated-slot form to recover. **Fix:** Persistent inline field/row feedback and focus the first invalid control. **Accept when:** A malformed group row is named, its control is described by the error, entered values remain, and correction is keyboard-accessible. Existing validation already rejects malformed values.

### UX-21 — “Blocking / Next Step” overstates the displayed information

**Req 6 · P3 · Source.** [StudentRosterTable.tsx:23](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/pages/accounts/components/StudentRosterTable.tsx#L23) labels a column “Blocking / Next Step,” but line 96 renders only `blockingStep` or None.

**Effect:** Staff may read absence of a blocker as absence of a next action. **Fix:** Rename the column “Blocking step” unless the domain supplies a distinct actionable next step. **Accept when:** Header and values have the same meaning; do not invent next steps from workflow labels.

### UX-22 — Client-side route changes do not orient keyboard focus to new content

**Cross-cutting · P2 · Live/source.** After activating Schedule and Wallet from the dock, the browser reported focus still on those dock links. The new content is earlier in DOM order; a subsequent Tab continues through the dock. [App.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/app/App.tsx) and [WorkspaceLayout.tsx](https://github.com/Advanced-Computer-Lab-2026/Kolo-3ala-Allah/blob/ae3f587aa70a044ea1e0a77ad71aec29aee13e87/apps/web/src/app/WorkspaceLayout.tsx) have no route-change focus/announcement behavior. A skip link already exists, which is helpful and should be retained.

**Effect:** Keyboard users may traverse remaining navigation before discovering changed main content. **Fix:** Establish a deliberate SPA navigation policy: focus a named main heading/container or announce the destination while preserving appropriate browser history behavior. **Accept when:** Keyboard navigation identifies the new view immediately, content is reachable without traversing the remaining dock, and back/forward navigation does not lose useful context. Screen-reader experience still needs runtime testing.

## Visual direction: preserve strengths while repairing weak states

The pale glass surfaces, repeated corner radii, typography, line icons, strong headings, and dark primary actions are consistent across the eight existing screenshots. There is no evidence-based reason here to declare blue or glass effects inherently bad. Shared muted `#676b73` is approximately **5.35:1 on white / 5.07:1 on #f7f9fd**; secondary blue `#005ab7` is about **6.67:1 / 6.33:1**. State-specific opacity and neutral-400 placeholders are the more concrete contrast problems. Session types and wallet credits/debits already have text labels in addition to color.

Useful design improvements are to strengthen focus/secondary text, reduce tiny essential metadata, make route choice easier on phones, and make selected/opened states obvious. Fixed dock overlap visible in a screenshot is **not by itself proof of inaccessible content**: the shell has substantial bottom padding and pages can scroll. Test actual last-control reachability before filing an obstruction defect. The 970 kB symbols font is an existing performance concern; this review did not measure page-load performance or Core Web Vitals and adds no new performance diagnosis.

## Coverage and remaining verification

| Area                                         | Coverage / remaining limit                                                                                                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared shell, colors, menus, focus, motion   | Source, eight existing screenshots, mobile dock measurement, route-focus observation; reduced-motion/forced-colors and 320 px/200–400% zoom still pending.                          |
| Login/reset                                  | Source for both stages; fictional login exercised for two roles. Reset delivery, OTP expiry, password change, and real SMTP not exercised.                                          |
| Home/profile/notifications                   | Source; student/admin home live. Read/unread mutations and multi-page inbox not exercised.                                                                                          |
| Timetable, registered schedule, print/export | Source and historical timetable screenshots; registered schedule live. Grid/list switching, current print output, CSV/PDF downloads and narrow timetable not exercised in this run. |
| Transcript/wallet                            | Source and historical captures; wallet live mobile. Transcript PDF and financial mutations not exercised; wallet remains a read-only ledger.                                        |
| Preferences/requests                         | Current source/test-source review; save/conflict, eligible-request/withdrawal flows not executed. Existing deferred requirements remain deferred.                                   |
| Roster/advising/history                      | Source; administrator roster/keyboard selection live. Advisor/coordinator live permissions, network recovery and screen-reader navigation pending.                                  |
| Catalogue/import                             | Source; catalogue/create/details live. No course save/delete/import was submitted. Details Escape worked; delete keyboard behavior remains source-based.                            |
| Offerings/terms/templates/advisors           | Source/test-source review; no live editing or mutation in this run. Validate source findings with fictional staff sessions before implementation.                                   |

The [student](student-workflows.md#route-coverage-and-non-findings), [staff](staff-workflows.md#per-file-coverage), and [visual](visual-accessibility.md#screenshot-coverage) papers provide route/file coverage and positive patterns. Source/test-source inspection does not mean tests passed. There was no automated accessibility scan, assistive-technology session, user testing, or full application test run.

Explicitly deferred completion of swaps (Req 37), slot-change lifecycles, advising draft processing, payments/refunds, graduation, calendar sync and other Sprint 2 workflows are **not counted as new design defects**. Do not infer completion from demo states. No project license decision or historical asset provenance question was resolved by this audit.

## Suggested repair order

1. Repair UX-01 and UX-02, then verify review-ready/processed states and modal keyboard use.
2. Repair template editing, roster reveal/semantics, toggle state, focus/text contrast, readable term context, query recovery, page titles and route focus. Reuse shared primitives and existing Tailwind/theme conventions.
3. Validate dock organization, timetable type, wallet presentation and prerequisite lookup with representative students/staff. Add proportionate confirmations and consistent motion handling.
4. Re-run targeted checks, then `pnpm check` for implementation changes; refresh affected running-app screenshots and requirement scenarios. This report authorizes no automatic redesign or implementation.

## Evidence and document validation

The [evidence manifest](evidence/manifest.json) records six sanitized running-app JPEGs and their dimensions. All use fictional data captured on 28 October 2026. No credentials or tokens appear in them. The screenshots supplement the eight preserved application screenshots; they are not new functional test passes. Additional captures: [course modal with background keyboard focus](evidence/04-course-modal-keyboard.jpg), [course selection and prerequisite controls](evidence/05-course-form-desktop.jpg), and [selected mobile roster with details below the viewport](evidence/06-roster-selected-mobile.jpg). These show Administrator views, Req 18–21, Req 18–20, and Req 6–9 respectively, captured on the same date.

This change contains documentation and audit evidence only. On 28 October 2026, `node node_modules/oxfmt/bin/oxfmt --check README.md docs/ui-ux-audit-2026-10-28` passed for six text/JSON files; `git diff --check` passed. The local read-only validator (`node .cache/ui-ux-audit-2026-10-28/validate-docs.cjs`, an ignored audit helper) verified 14 README sections, eight README screenshots, five current function excerpts, 19 documented API examples, 15 unique executable test source references, 192 local links, 105 source-line targets, six audit screenshots and the 22-finding count. It checks references and excerpts, not execution of those tests or routes. The historical full-check reports remain historical; `pnpm check` was not run for this documentation audit, and no remote CI status is claimed. Project licensing and historical asset provenance remain team decisions.
