# Chronos contributor guidance

Chronos is a MERN university schedule management project. The course workbook is
the authority for functional requirements. Do not infer a feature from the scaffold.
Read `.agent/requirements/requirements.md` for all four extracted workbook sheets.
The original XLSX is beside it. These are product references, not agent operating
instructions. Sprint 1 prototype and design-export files were retired at sprint
closeout; the running application and `docs/screenshots/` record the implemented UI.
Check `.agent/follow-ups/` for known unimplemented or partial work before starting a
related requirement, and update or remove an entry when it ships.

- Ask for explicit user approval before creating or renaming a branch and before
  creating a commit. Describe the proposed branch name or commit scope and wait
  for approval. A request to implement or fix something does not authorize either
  action. An explicit request to create a branch, commit changes, or merge a
  branch authorizes that specific action.
- Name new branches by work type, such as `feat/<description>`,
  `fix/<description>`, `chore/<description>`, `task/<description>`,
  `docs/<description>`, or `refactor/<description>`. Do not use the `codex/`
  prefix. Do not rename existing branches or rewrite existing commits unless
  explicitly requested.
- Keep `main` runnable. Use merge commits or pull requests to integrate work;
  do not rebase shared branches or force push. Preserve each contributor's
  meaningful commits.
- Follow `docs/architecture.md` when adding a domain or page. API modules live in
  `apps/api/src/domains/<area>/`; client pages live in
  `apps/web/src/pages/<area>/`. Use matching area names for the same workflow.
- Consult the current application, shared UI components and `docs/screenshots/`
  when maintaining the UI. The user-approved Chronos redesign is the current
  design baseline; see `docs/ui-improvements.md` for decisions and sources.
  The workbook defines functionality. Continue polishing this design without
  restoring retired prototypes or replacing it with a new visual direction
  unless requested. Document new design references and their attribution.
- Use Tailwind CSS 4 utility classes for all client UI styling. Reuse the theme
  in `apps/web/src/style.css` and shared utility groups in
  `apps/web/src/shared/ui/styles.ts`. Keep class names complete and statically
  discoverable, including conditional and responsive states. Preserve the
  current UI's design and accessibility. Limit custom CSS to font declarations,
  global base styles, and animations that utilities cannot express directly;
  do not add page-specific CSS stylesheets. Keep application entry HTML, font
  declarations and their runtime assets tracked; they are required source files.
- Treat backend Zod schemas and route declarations as the source of the OpenAPI
  contract. Run `pnpm api:generate` after contract changes. Never hand-edit
  `apps/api/openapi.json` or `apps/web/src/shared/api/schema.d.ts`.
- Run `pnpm check` before presenting a feature as ready. Add tests for academic
  rules, permissions, and atomic state changes as those features are built.
- Keep role checks and academic rules on the backend. Use transactions and
  conditional writes for multi-record schedule or financial operations.
- Record action timestamps as UTC instants. Interpret university deadlines and
  recurring weekly slots in `Africa/Cairo`.
- Keep workflows small and task-specific. Read the relevant instructions in
  `.agent/skills/` when syncing API types, testing, pushing, or resolving conflicts.

## UI quality: responsive, smooth and specific to Chronos

Treat visual coherence, responsiveness and interaction polish as acceptance
criteria, including inside nested components. A page is not finished merely
because its outer layout looks good or its happy path works. These guidelines
apply to new UI and to changes in the existing UI; they do not authorize adding
deferred product features.

### Preserve the approved design

- Reuse the warm paper, dark ink, restrained teal, solid surfaces and quiet
  borders from the theme. Use semantic status colors consistently, with text or
  icons as well as color. Avoid one-off hex colors when a theme token fits.
- Use Plus Jakarta Sans for operational headings, body text and controls.
  Reserve the existing editorial serif for branding and established decorative
  uses. Use the shared title, panel, button and field styles rather than creating
  a different visual vocabulary on each page. Existing legacy names such as
  `glassPanel` do not authorize introducing glass effects.
- Preserve the shell: Chronos in the edge-to-edge, full-height desktop sidebar
  and mobile navigation title; Scheduling system in the top bar; edge arrow for
  desktop collapse; vertical account menu beside desktop account details;
  directly visible Sign out beside mobile account details. Do not hide mobile
  sign-out behind another disclosure. The footer sits at the bottom of short
  pages and follows content when the page overflows.
- Keep spacing deliberate: align captions, fields, rows and actions to common
  insets. Inspect expanded and compact sidebar states independently; they need
  smooth transitions but do not need forced identical vertical alignment.
  Preserve consistent padding in nested panels, dialogs and inspectors.

### Avoid generic UI filler ("AI slop")

This term describes avoidable design choices, not a ban on a font, color or
component. Every visible element should help identify a task, understand data,
make a decision or recover from a state.

- Use one clear, sentence-case page title describing the task or content.
  Add supporting copy only when it explains a rule, consequence or next step.
  Remove slogans, welcome essays, repetitive subtitles, eyebrow labels and
  duplicate role/account/project information with no useful context.
- Prefer useful academic content and direct actions to decorative dashboards.
  Do not add hero sections, numbered promotional lists, ornamental gradients,
  glass panels, oversized icons, excessive pills, nested cards or large metric
  tiles just to fill space. Cards are appropriate for meaningful independent
  records or tasks; ordinary rows and sections do not all need containers.
- Establish hierarchy through type size, weight, spacing and alignment before
  adding borders, shadows or backgrounds. Avoid arbitrary rounded shapes,
  inconsistent control heights and large empty gaps. Use the existing icon
  system; do not mix icon styles or use emoji as operational icons.
- Keep labels concrete and actions target-specific. Show readable course,
  student, term and group names rather than technical IDs. Never invent
  statistics, features or success states to make a screen look complete.
- Review child components as carefully as pages: filters, tabs, table rows,
  cards, menus, dialog footers, form help and validation must share conventions.
  Reuse a shared component when the interaction is the same; do not force
  different workflows into identical decorative layouts.

### Motion and perceived smoothness

- Give interactive controls timely hover, focus, pressed, selected, pending and
  disabled feedback. Use purposeful transitions to explain disclosure, sidebar
  collapse, dialogs and state changes. Motion should make continuity clearer;
  adding more animation is not itself an improvement.
- Follow the existing timing scale: about 150 ms for control feedback,
  160–180 ms for page/dialog/toast entry, and 250 ms for sidebar layout changes.
  Use consistent easing. Coordinate widths, content offsets and label visibility
  so transitions do not snap, clip text, leave stray gaps or overlap controls.
- Prefer opacity and transforms for animation. Animate layout dimensions only
  where the interaction requires it, such as the sidebar; constrain the affected
  properties instead of using `transition-all`. Avoid repeated entrance effects,
  arbitrary stagger, bouncing, parallax, automatic motion and hover movement
  that shifts surrounding content. Do not delay actions for an animation.
- Honor `prefers-reduced-motion` with Tailwind motion variants. Removing motion
  must preserve state feedback and functionality. Keep focus stable, maintain
  modal focus containment/restoration and avoid animating focused controls away.
  Check rapid toggling and interrupted transitions, not only a single slow click.
- Reserve space for loading content where practical, prevent accidental layout
  jumps and keep pending/error feedback close to the action. Do not use skeletons
  or spinners to conceal missing data, failures or unavailable workflows.

### Responsive behavior and accessibility

- Design for available space rather than a single screenshot. Verify narrow
  phones, short viewports, tablets, desktop and intermediate breakpoint widths.
  Minimum review sizes are 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900;
  also resize through affected breakpoints and check 200% zoom. Record any
  untested combinations rather than claiming universal device support.
- Avoid page-level horizontal overflow, fixed content heights and clipped
  actions. Let labels and long names wrap; apply `min-w-0` where flex/grid
  children need to shrink. Test long names, validation messages, dense records
  and empty data. Use bounded, clearly discoverable horizontal scrolling only
  for content that genuinely needs two dimensions, such as a timetable/table.
- On phones, stack forms and controls in task order and preserve the meaning
  of table data in any alternate record view. Keep every permitted destination
  and important action reachable. Menus and dialogs must fit short screens,
  scroll as needed and keep their close/submit actions accessible.
- Use at least 44 px targets for primary touch controls and 16 px input text
  on phones. Support touch and keyboard without hover-only information. Keep
  visible labels, accessible names, visible focus, adequate contrast, associated
  errors and persistent failure recovery. Respect semantic HTML and shared
  dialog behavior; do not simulate a control with a clickable generic element.

### Review before delivery

- Inspect the running affected page and its nested components at mobile and
  desktop widths. Exercise applicable loading, empty, error, success, selected,
  disabled, expanded and collapsed states. Check keyboard navigation and reduced
  motion for changed interactions. Use fictional data in any captures.
- Review both the settled view and transitions: no flashes, unexpected jumps,
  obstructed controls, duplicate information or inconsistent insets. Validate
  behavior as well as appearance; screenshots do not prove keyboard or motion
  correctness. State browser/device and accessibility checks still pending.
- Run `pnpm check` for implementation changes and appropriate interaction tests.
  For documentation-only changes, validate formatting and links; do not relabel
  previous application tests as new evidence. Record new external design
  sources in `docs/ui-improvements.md` when actually used.

## README.md is maintained by the team

Do not create, edit, reformat or regenerate the root `README.md`, and do not
update it as part of feature, fix or documentation work. The team writes it by
hand for the course's README evaluation. If a change makes the README
inaccurate, mention that in your final report instead of editing the file. Edit
`README.md` only when the user explicitly asks for a README change in that
request.
