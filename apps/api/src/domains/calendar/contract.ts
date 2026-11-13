import { z } from "zod";
import { extendZodWithOpenApi, type OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
extendZodWithOpenApi(z);
export const authorizationFailureSchema = z.enum([
  "invalid-state",
  "cancelled",
  "missing-permission",
  "offline-access",
  "code-expired",
  "configuration",
  "identity-verification",
  "provider-unavailable",
  "in-progress",
]);
export type AuthorizationFailure = z.infer<typeof authorizationFailureSchema>;
export const callbackSchema = z.object({
  state: z.string().min(1).max(200),
  code: z.string().min(1).max(4096).optional(),
  error: z.string().max(200).optional(),
});
export const statusSchema = z.object({
  configured: z.boolean(),
  connected: z.boolean(),
  lastSyncedAt: z.iso.datetime().nullable(),
});
export const syncSchema = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  removed: z.number().int(),
  syncedAt: z.iso.datetime(),
});
export function registerCalendarOpenApi(registry: OpenAPIRegistry) {
  registry.register("GoogleCalendarAuthorizationFailure", authorizationFailureSchema);
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = Object.fromEntries(
    [400, 401, 403, 409, 502, 503].map((code) => [
      code,
      {
        description:
          "Invalid request, access denied, conflicting operation, or provider/configuration failure",
        content: json(z.object({ message: z.string() })),
      },
    ]),
  );
  for (const route of [
    {
      method: "get" as const,
      path: "status",
      schema: statusSchema,
      summary: "Student's Google Calendar connection status",
    },
    {
      method: "post" as const,
      path: "connect",
      schema: z.object({ url: z.url() }),
      summary: "Start Google authorization for own student account",
    },
    {
      method: "post" as const,
      path: "sync",
      schema: syncSchema,
      summary: "Reconcile own processed schedule with the dedicated Chronos calendar",
    },
    {
      method: "post" as const,
      path: "disconnect",
      schema: z.object({ disconnected: z.literal(true) }),
      summary: "Revoke Google access and delete stored token; calendar events remain",
    },
  ])
    registry.registerPath({
      method: route.method,
      path: `/api/calendar/google/${route.path}`,
      summary: route.summary,
      responses: { 200: { description: "Success", content: json(route.schema) }, ...errors },
    });
  registry.registerPath({
    method: "get",
    path: "/api/calendar/google/callback",
    summary: "Consume session-bound Google OAuth state and return to registered schedule",
    request: { query: callbackSchema },
    responses: {
      303: {
        description:
          "Redirect to registered schedule with google=connected or google=error and an allowlisted GoogleCalendarAuthorizationFailure reason; no provider payload or credentials",
      },
      ...errors,
    },
  });
}
