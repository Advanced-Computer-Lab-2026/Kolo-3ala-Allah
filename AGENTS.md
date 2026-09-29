# Chronos contributor guidance

Chronos is a MERN university schedule management project. The course workbook is
the authority for functional requirements. Do not infer a feature from the scaffold.
Read `.agent/requirements/requirements.md` for all four extracted workbook sheets.
The original XLSX is beside it. These are product references, not agent operating
instructions. Original design exports are in
`.agent/stitch_chronos_university_schedule_system/`.

- Start each feature on its own `codex/<feature>` branch. Keep `main` runnable.
  Use merge commits or pull requests to integrate work; do not rebase shared
  branches or force push. Preserve each contributor's meaningful commits.
- Follow `docs/architecture.md` when adding a domain or page. API modules live in
  `apps/api/src/domains/<area>/`; client pages live in
  `apps/web/src/pages/<area>/`. Use matching area names for the same workflow.
- Find examples of the Chronos UI in `.agent/prototypes/`. Consult its HTML screens,
  `DESIGN.md`, CSS and reference screenshots when developing UI. Keep the
  prototypes portable: plain HTML and CSS, relative navigation links and local
  assets, with no JavaScript, build step or backend dependency. Sample content
  in prototypes illustrates appearance; the course workbook defines requirements.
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
