---
name: sync-api-contract
description: Regenerate Chronos OpenAPI and frontend types after an API contract change.
---

# Sync the API contract

Use backend Zod schemas and OpenAPI route declarations as the source of truth.
After changing an endpoint's path, parameters, request, response, or error shape,
run `pnpm api:generate` from the repository root and then `pnpm typecheck`.

Do not edit `apps/api/openapi.json` or `apps/web/src/shared/api/schema.d.ts` by hand.
If generation fails, fix the source declaration or generator configuration.
Report any frontend call sites that need updating.
