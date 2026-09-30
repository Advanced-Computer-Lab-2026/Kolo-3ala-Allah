import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { decodeCursor, notificationIdSchema } from "./cursor.js";

export const notificationActionSchema = z
  .string()
  .max(500)
  .refine(
    (value) => value.startsWith("/") && !value.startsWith("//") && !/[\\\s\p{Cc}]/u.test(value),
    "Notification links must be local application paths.",
  );
// Internal producer contract; there is intentionally no public send endpoint.
export const notificationEventSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  recipientUserId: z.string().trim().min(1).max(200),
  type: z
    .string()
    .max(100)
    .regex(/^[a-z][a-z\d]*(?:[.-][a-z\d]+)+$/),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(2000),
  occurredAt: z.iso.datetime(),
  actionUrl: notificationActionSchema.nullable().default(null),
  source: z
    .object({ area: z.string().min(1).max(50), entityId: z.string().min(1).max(200) })
    .nullable()
    .default(null),
});
export type NotificationEvent = z.infer<typeof notificationEventSchema>;
export const notificationSchema = z.object({
  id: notificationIdSchema,
  type: z.string(),
  title: z.string(),
  body: z.string(),
  occurredAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  actionUrl: notificationActionSchema.nullable(),
  source: z.object({ area: z.string(), entityId: z.string() }).nullable(),
});
export type NotificationView = z.infer<typeof notificationSchema>;
export const notificationQuerySchema = z.object({
  filter: z.enum(["all", "unread"]).default("all"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z
    .string()
    .max(512)
    .refine((value) => decodeCursor(value) !== null, "Invalid pagination cursor.")
    .optional(),
});
export const notificationPageSchema = z.object({
  items: z.array(notificationSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().nonnegative(),
});
export type NotificationPage = z.infer<typeof notificationPageSchema>;

export function registerNotificationsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid request", content: json(z.object({ message: z.string() })) },
    401: { description: "Unauthenticated or inactive account" },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/notifications",
    summary: "Current account's notifications, newest first",
    request: { query: notificationQuerySchema },
    responses: {
      200: { description: "Recipient-scoped inbox", content: json(notificationPageSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/notifications/unread-count",
    summary: "Current account's unread notification count",
    responses: {
      200: {
        description: "Unread count",
        content: json(z.object({ unreadCount: z.number().int().nonnegative() })),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/notifications/{notificationId}/read",
    summary: "Mark one own notification read (idempotent)",
    request: { params: z.object({ notificationId: notificationIdSchema }) },
    responses: {
      200: { description: "Read notification", content: json(notificationSchema) },
      403: { description: "Untrusted request origin" },
      404: { description: "Notification not found in own inbox" },
      ...errors,
    },
  });
}
