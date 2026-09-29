# Chronos contributor guidance

Chronos is a MERN university schedule management project. The course workbook is
the authority for functional requirements. Do not infer a feature from the scaffold.

- Start each feature on its own `codex/<feature>` branch. Keep `main` runnable.
  Use merge commits or pull requests to integrate work; do not rebase shared
  branches or force push. Preserve each contributor's meaningful commits.
- Treat backend Zod schemas and route declarations as the source of the OpenAPI
  contract. Run `pnpm api:generate` after contract changes. Never hand-edit
  `apps/api/openapi.json` or `apps/web/src/api/schema.d.ts`.
- Run `pnpm check` before presenting a feature as ready. Add tests for academic
  rules, permissions, and atomic state changes as those features are built.
- Keep role checks and academic rules on the backend. Use transactions and
  conditional writes for multi-record schedule or financial operations.
- Record action timestamps as UTC instants. Interpret university deadlines and
  recurring weekly slots in `Africa/Cairo`.
- Keep workflows small and task-specific. Relevant repo skills live in
  `.codex/skills/`.
