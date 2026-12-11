import { roomAvailabilityQuerySchema, roomAvailabilitySchema } from "./availability-contract.js";
import { z } from "zod";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { createReservationSchema, reservationSchema } from "./reservation-contract.js";
import { pageQuerySchema } from "./contract.js";
const eventId = z.string().regex(/^[a-f\d]{24}$/i);
export const createHallRequestSchema = createReservationSchema.safeExtend({
  eventId: eventId.toLowerCase().optional(),
});
export const hallRequestParamsSchema = z.object({ requestId: z.string().regex(/^[a-f\d]{24}$/i) });
export const hallDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ revision: z.number().int().min(1), decision: z.literal("approve") }).strict(),
  z
    .object({
      revision: z.number().int().min(1),
      decision: z.literal("reject"),
      reason: z.string().trim().min(1).max(500),
    })
    .strict(),
]);
export const withdrawHallRequestSchema = z.object({ revision: z.number().int().min(1) }).strict();
export const hallRequestQuerySchema = pageQuerySchema.extend({
  requestId: z
    .string()
    .regex(/^[a-f\d]{24}$/i)
    .optional(),
  status: z.enum(["all", "pending", "approved", "rejected", "withdrawn", "expired"]).default("all"),
});
export const hallRequestViewSchema = z.object({
  id: z.string(),
  organizerId: z.string(),
  organizerName: z.string().nullable().optional(),
  organizerEmail: z.string().nullable().optional(),
  eventId: eventId.optional(),
  eventTitle: z.string().nullable().optional(),
  roomId: z.string(),
  roomCode: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  purpose: z.string(),
  attendance: z.number(),
  status: z.enum(["pending", "approved", "rejected", "withdrawn", "expired"]),
  revision: z.number(),
  createdAt: z.iso.datetime(),
  decidedAt: z.iso.datetime().nullable(),
  decidedBy: z.string().nullable(),
  reason: z.string().nullable(),
  reservationId: z.string().nullable(),
  timezone: z.literal("Africa/Cairo"),
});
export const eventBookingSchema = z.object({
  status: z.enum([
    "not-requested",
    "pending",
    "confirmed",
    "rejected",
    "withdrawn",
    "cancelled",
    "expired",
    "completed",
  ]),
  request: hallRequestViewSchema.nullable(),
  reservation: reservationSchema.nullable(),
  actions: z.object({
    canRequestHall: z.boolean(),
    canWithdrawRequest: z.boolean(),
    canCancelReservation: z.boolean(),
  }),
  timezone: z.literal("Africa/Cairo"),
});
export function registerHallRequestsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid input" },
    401: { description: "Authentication required" },
    403: { description: "Active eligible role or trusted origin required" },
    404: { description: "Hall request or owned event not found" },
    409: { description: "Stale decision, expired request, limit or occupancy conflict" },
  };
  const response = {
    200: { description: "Hall request", content: json(hallRequestViewSchema) },
    ...errors,
  };
  registry.registerPath({
    method: "get",
    path: "/api/rooms/hall-requests/availability",
    summary: "Search lecture-hall availability as an advisor or club head",
    request: { query: roomAvailabilityQuerySchema },
    responses: {
      200: {
        description: "Advisor-only hall availability; pending requests do not hold space",
        content: json(roomAvailabilitySchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/hall-requests",
    summary: "Request a lecture hall for staff approval, optionally for an advisor event",
    request: { body: { required: true, content: json(createHallRequestSchema) } },
    responses: { ...response, 201: response[200] },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/hall-requests",
    summary: "List your own hall requests, or the approval queue for staff",
    request: { query: hallRequestQuerySchema },
    responses: {
      200: {
        description: "Own requests for advisors; queue for staff",
        content: json(
          z.object({
            items: z.array(hallRequestViewSchema),
            total: z.number(),
            limit: z.number(),
            offset: z.number(),
          }),
        ),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/hall-requests/{requestId}/decision",
    summary: "Approve or reject a pending lecture-hall request",
    request: {
      params: hallRequestParamsSchema,
      body: { required: true, content: json(hallDecisionSchema) },
    },
    responses: response,
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/hall-requests/{requestId}/withdraw",
    summary: "Withdraw your own pending lecture-hall request",
    request: {
      params: hallRequestParamsSchema,
      body: { required: true, content: json(withdrawHallRequestSchema) },
    },
    responses: response,
  });
}
