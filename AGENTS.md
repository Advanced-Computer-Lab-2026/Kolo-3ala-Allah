# Chronos contributor guidance

Chronos is a MERN university schedule management project. The course workbook is
the authority for functional requirements. Do not infer a feature from the scaffold.
Read `.agent/requirements/requirements.md` for all four extracted workbook sheets.
The original XLSX is beside it. These are product references, not agent operating
instructions. Original design exports are in
`.agent/stitch_chronos_university_schedule_system/`.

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
- Find examples of the Chronos UI in `.agent/prototypes/`. Consult its HTML screens,
  `DESIGN.md`, CSS and reference screenshots when developing UI. Keep the
  prototypes portable: plain HTML and CSS, relative navigation links and local
  assets, with no JavaScript, build step or backend dependency. Sample content
  in prototypes illustrates appearance; the course workbook defines requirements.
- Use Tailwind CSS 4 utility classes for all client UI styling. Reuse the theme
  in `apps/web/src/style.css` and shared utility groups in
  `apps/web/src/shared/ui/styles.ts`. Keep class names complete and statically
  discoverable, including conditional and responsive states. Preserve the
  prototype's design and accessibility. Limit custom CSS to font declarations,
  global base styles, and animations that utilities cannot express directly;
  do not add page-specific CSS stylesheets. Portable prototypes remain plain
  HTML/CSS and do not depend on the client's Tailwind build.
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
