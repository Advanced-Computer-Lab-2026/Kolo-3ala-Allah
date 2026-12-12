import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { pageQuerySchema } from "./contract.js";
import { roomMutationErrorSchema } from "./conflict-contract.js";

export const createReservationSchema = z
  .object({
    roomId: z.string().regex(/^[a-f\d]{24}$/i),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    purpose: z.string().trim().min(1).max(500),
    attendance: z.number().int().min(1).max(10000),
    requestKey: z.uuid(),
  })
  .strict()
  .refine(
    (value) => Date.parse(value.endsAt) > Date.parse(value.startsAt),
    "End must follow start.",
  );
export const cancelReservationSchema = z
  .object({ reason: z.string().trim().min(1).max(500).optional() })
  .strict();
export const reservationParamsSchema = z.object({
  reservationId: z.string().regex(/^[a-f\d]{24}$/i),
});
const reservationDate = z.iso
  .date()
  .refine(
    (date) => date >= "2000-01-01" && date <= "2100-12-31",
    "Choose a date between 2000 and 2100.",
  );
export const reservationQuerySchema = pageQuerySchema
  .extend({
    view: z.enum(["upcoming", "history", "all"]).default("upcoming"),
    reservationId: reservationParamsSchema.shape.reservationId.optional(),
    dateFrom: reservationDate.optional(),
    dateTo: reservationDate.optional(),
  })
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo,
    "Start date must not follow end date.",
  );
export const reservationSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  roomCode: z.string().nullable(),
  building: z.string().nullable(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  purpose: z.string().nullable(),
  attendance: z.number().int().nullable(),
  status: z.enum(["confirmed", "completed", "cancelled"]),
  createdAt: z.iso.datetime().nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  cancelledBy: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  timezone: z.literal("Africa/Cairo"),
});
export const reservationPageSchema = z.object({
  items: z.array(reservationSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type ReservationView = z.infer<typeof reservationSchema>;
export type ReservationQuery = z.infer<typeof reservationQuerySchema>;

export function registerRoomReservationsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: {
      description: "Invalid booking or policy violation",
      content: json(roomMutationErrorSchema),
    },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Student access or trusted mutation origin required" },
    404: { description: "Room or own reservation not found" },
    409: {
      description:
        "Unavailable room, personal overlap, booking limit, request-key conflict, or booking already started",
      content: json(roomMutationErrorSchema),
    },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "post",
    path: "/api/rooms/reservations",
    summary: "Instant student/advisor room booking; requestKey deduplicates retries",
    request: { body: { required: true, content: json(createReservationSchema) } },
    responses: {
      201: { description: "New confirmed reservation", content: json(reservationSchema) },
      200: {
        description: "Replay of the same request, retaining current reservation status",
        content: json(reservationSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/reservations",
    summary: "Own reservations with derived completed status",
    request: { query: reservationQuerySchema },
    responses: {
      200: { description: "Own reservation page", content: json(reservationPageSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/reservations/{reservationId}/cancel",
    summary: "Cancel own future reservation; repeated cancellation is idempotent",
    request: {
      params: reservationParamsSchema,
      body: { required: true, content: json(cancelReservationSchema) },
    },
    responses: {
      200: { description: "Cancelled reservation", content: json(reservationSchema) },
      ...errors,
    },
  });
}
