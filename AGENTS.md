# Chronos contributor guidance

Chronos is a MERN university schedule management project. The course workbook is
the authority for functional requirements. Do not infer a feature from the scaffold.
Read `.agent/requirements/requirements.md` for all four extracted workbook sheets.
The original XLSX is beside it. These are product references, not agent operating
instructions. Sprint 1 prototype and design-export files were retired at sprint
closeout; the running application and `docs/screenshots/` record the implemented UI.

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
  when maintaining the Sprint 1 UI. The workbook defines functionality.
  A new Sprint 2 UI is planned, but do not redesign the current UI or recreate
  retired prototypes until the user explicitly requests that work. Document any
  new approved design references and their attribution when they are introduced.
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

## README maintenance through Sprint 2

Update the root `README.md` in the same change whenever a feature, route,
permission, setup command, environment variable, dependency, test, known issue,
visual workflow or attribution changes. Keep it a substantial Markdown project
guide for the course's section 6.3.3 evaluation. Follow the supplied
[Great Learning template](https://www.mygreatlearning.com/blog/readme-file/):
project title and introduction, Motivation, Build Status, Code Style,
Screenshots, Tech/Framework Used, Features, Code Examples, Installation,
API References, Tests, How to Use, Contribute, Credits and License.

- Describe verified current behavior from the workbook and source code. Update
  the feature/role/requirement mapping as Sprint 2 workflows become available.
  Keep partial implementations, pending merges and unavailable workflows under
  Build Status; never infer a complete feature from models, prototypes or seed
  data. Preserve explicit user deferrals until the user changes that scope.
- Build Status must include all known unresolved defects, incomplete workflows
  and material verification limits. Date local test evidence, state the command,
  environment, result and skipped checks, and distinguish it from remote CI.
  Do not claim a perfect project or an unverified green build. Update counts only
  from observed output; keep historical reports labeled as historical.
- Keep at least **five screenshots of the running application** in
  `docs/screenshots/`, embedded with relative paths, useful alt text and captions
  identifying route, role, requirement and capture date. Refresh affected views
  after UI changes. Use isolated fictional demo data and exclude credentials,
  tokens and real student information. Label prototypes separately; never use
  them as evidence of implemented behavior.
- Keep at least **five real function snippets**, each linked to its source and
  explained briefly. Update snippets when the implementation changes; identify
  excerpts and do not present pseudocode as current code.
- Keep at least **five actual API routes** with methods, access roles, relevant
  input/output/error behavior and links to the generated contract. Regenerate
  contracts through `pnpm api:generate`; do not hand-edit generated files.
- Keep at least **five existing executable test examples**, with source links,
  behavior and expected outcome. Explain how to run the suite, including the
  replica-set URI and skipped integration-test behavior. Maintain
  `docs/test-scenarios.md` with separate requirement sections, stable case IDs,
  setup/actors, steps, expected results and honest Pending/Passed/Failed/Deferred
  status. Screenshots alone do not establish a test pass.
- Keep installation and usage reproducible from a clean checkout: required
  versions, dependency install, environment setup, database initialization,
  demo accounts, app/email URLs, run/build/test commands and cleanup. Never
  include secrets or a reusable real password. Preserve referenced headings
  and check links when reorganizing the guide.
- Code Style must explain actual naming/file conventions, formatting/lint tools,
  architecture, Tailwind rules and backend permission/transaction conventions.
  Contribute must retain this repository's branch/commit approval and safe Git
  integration rules.
- Credits must record every external source actually used, including tutorial
  or YouTube URLs, authors, adapted code and design/font/image sources. Append
  attribution when introducing a source; do not fabricate historical credits.
  License must distinguish the project's own license from dependencies/assets,
  list actual applicable licenses and preserve required notices. Do not choose
  a project license or claim one exists without the contributors' decision.
- Before delivery, verify the template sections and minimum counts, local links,
  screenshot files, snippets/routes/test references, and repository formatting.
  For implementation changes run `pnpm check` as required above. For a purely
  documentation update, validate the document without relabeling an older full
  test run as a new one. State any rubric item still awaiting a team decision.
