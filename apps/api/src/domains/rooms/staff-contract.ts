import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { pageQuerySchema } from "./contract.js";
import { reservationSchema, reservationParamsSchema } from "./reservation-contract.js";
import { roomMutationErrorSchema } from "./conflict-contract.js";

const id = z.string().regex(/^[a-f\d]{24}$/i);
const date = z.iso
  .date()
  .refine(
    (date) => date >= "2000-01-01" && date <= "2100-12-31",
    "Choose a date between 2000 and 2100.",
  );
const filters = pageQuerySchema.extend({
  roomId: id.optional(),
  dateFrom: date.optional(),
  dateTo: date.optional(),
});
const ordered = (value: { dateFrom?: string | undefined; dateTo?: string | undefined }) =>
  !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo;
export const staffReservationQuerySchema = filters
  .extend({
    reservationId: id.optional(),
    organizerId: z.string().trim().min(1).max(200).optional(),
    status: z.enum(["all", "upcoming", "ongoing", "completed", "cancelled"]).default("all"),
  })
  .refine(ordered, "Start date must not follow end date.");
export const staffBlockQuerySchema = filters
  .extend({ view: z.enum(["all", "upcoming", "history"]).default("all") })
  .refine(ordered, "Start date must not follow end date.");
export const staffReasonSchema = z.object({ reason: z.string().trim().min(1).max(500) }).strict();
export const createRoomBlockSchema = z
  .object({
    roomId: id,
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    reason: staffReasonSchema.shape.reason,
    requestKey: z.uuid().optional(),
  })
  .strict()
  .refine(
    (value) => Date.parse(value.endsAt) > Date.parse(value.startsAt),
    "End must follow start.",
  );
export const roomBlockParamsSchema = z.object({ blockId: id });
export const staffReservationSchema = reservationSchema.extend({
  organizer: z
    .object({ id: z.string(), fullName: z.string().nullable(), email: z.string().nullable() })
    .nullable(),
  cancelledByName: z.string().nullable(),
  cancelledByEmail: z.string().nullable(),
  cancelledByRole: z.string().nullable(),
});
export const staffReservationPageSchema = z.object({
  items: z.array(staffReservationSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export const roomBlockSchema = z.object({
  cancelledReservationCount: z.number().int().nonnegative().optional(),
  id: z.string(),
  roomId: z.string(),
  roomCode: z.string().nullable(),
  building: z.string().nullable(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  active: z.boolean(),
  status: z.enum(["upcoming", "ongoing", "completed", "removed"]),
  reason: z.string().nullable(),
  createdAt: z.iso.datetime().nullable(),
  createdBy: z.string().nullable(),
  createdByName: z.string().nullable(),
  createdByEmail: z.string().nullable(),
  createdByRole: z.string().nullable(),
  removedAt: z.iso.datetime().nullable(),
  removedBy: z.string().nullable(),
  removedByName: z.string().nullable(),
  removedByEmail: z.string().nullable(),
  removedByRole: z.string().nullable(),
  removalReason: z.string().nullable(),
  timezone: z.literal("Africa/Cairo"),
});
export const roomBlockPageSchema = z.object({
  items: z.array(roomBlockSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export type StaffReservationQuery = z.infer<typeof staffReservationQuerySchema>;
export type StaffBlockQuery = z.infer<typeof staffBlockQuerySchema>;
export type StaffReservationView = z.infer<typeof staffReservationSchema>;
export type RoomBlockView = z.infer<typeof roomBlockSchema>;
export type CreateRoomBlockInput = z.infer<typeof createRoomBlockSchema>;

export function registerRoomStaffOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: {
      description: "Invalid query, closure interval, or missing reason",
      content: json(roomMutationErrorSchema),
    },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Administrator/coordinator role or trusted write origin required" },
    404: { description: "Room, reservation or closure not found" },
    409: {
      description:
        "Confirmed bookings conflict, overlapping closure, or reservation already started",
      content: json(roomMutationErrorSchema),
    },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/rooms/staff/reservations",
    summary: "Staff reservation oversight, with owner details and Cairo date filters",
    request: { query: staffReservationQuerySchema },
    responses: {
      200: { description: "Reservation page", content: json(staffReservationPageSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/staff/reservations/{reservationId}/cancel",
    summary: "Explicit staff cancellation of a future reservation, with a required reason",
    request: {
      params: reservationParamsSchema,
      body: { required: true, content: json(staffReasonSchema) },
    },
    responses: {
      200: { description: "Cancelled reservation", content: json(staffReservationSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/staff/blocks",
    summary: "Staff closure history and upcoming room blocks",
    request: { query: staffBlockQuerySchema },
    responses: {
      200: { description: "Closure page", content: json(roomBlockPageSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/staff/blocks",
    summary: "Create a dated closure without displacing confirmed bookings",
    request: { body: { required: true, content: json(createRoomBlockSchema) } },
    responses: {
      201: { description: "Closure created", content: json(roomBlockSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/staff/blocks/{blockId}/remove",
    summary: "Remove a closure while retaining its audit history",
    request: {
      params: roomBlockParamsSchema,
      body: { required: true, content: json(staffReasonSchema) },
    },
    responses: {
      200: { description: "Removed closure", content: json(roomBlockSchema) },
      ...errors,
    },
  });
}
