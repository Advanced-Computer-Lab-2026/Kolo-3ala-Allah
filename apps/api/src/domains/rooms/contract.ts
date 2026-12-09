import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { roomMutationErrorSchema } from "./conflict-contract.js";

const label = z.string().trim().min(1).max(200);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm.");
export const openingHoursSchema = z
  .array(z.object({ day: z.number().int().min(0).max(6), startTime: time, endTime: time }).strict())
  .max(70)
  .superRefine((hours, context) => {
    hours.forEach((hour, index) => {
      if (hour.endTime <= hour.startTime)
        context.addIssue({
          code: "custom",
          path: [index, "endTime"],
          message: "Opening hours must end after they start on the same day.",
        });
      if (
        hours
          .slice(0, index)
          .some(
            (other) =>
              other.day === hour.day &&
              other.startTime < hour.endTime &&
              hour.startTime < other.endTime,
          )
      )
        context.addIssue({
          code: "custom",
          path: [index],
          message: "Opening intervals must not overlap.",
        });
    });
  });
const roomFields = z.object({
  code: label,
  building: label,
  capacity: z.number().int().min(1).max(10000),
  facilities: z.array(label).max(30),
  aliases: z.array(label).max(100),
  openingHours: openingHoursSchema,
  active: z.boolean(),
});
export const createRoomSchema = roomFields
  .extend({
    facilities: roomFields.shape.facilities.default([]),
    aliases: roomFields.shape.aliases.default([]),
    openingHours: openingHoursSchema.default([]),
    active: z.boolean().default(true),
  })
  .strict()
  .refine(
    (room) =>
      new Set([room.code, ...room.aliases].map((label) => label.trim().toLowerCase())).size <= 100,
    "A room may claim at most 100 distinct labels, including its code.",
  );
export const updateRoomSchema = roomFields
  .partial()
  .extend({ revision: z.number().int().min(1) })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== "revision"),
    "Provide a room field to update.",
  );
export const reservationPermissionSchema = z
  .object({
    revision: z.number().int().min(1),
    mode: z.enum(["closed", "all-free", "selected-weekly"]),
    hours: openingHoursSchema,
    scheduleDerived: z.boolean().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if ((value.mode === "selected-weekly") !== value.hours.length > 0)
      context.addIssue({
        code: "custom",
        path: ["hours"],
        message: "Provide weekly hours only for selected-weekly permissions.",
      });
  });
export const calculatedAvailabilityQuerySchema = z.object({ date: z.iso.date() }).strict();
export const calculatedAvailabilitySchema = z.object({
  date: z.iso.date(),
  timezone: z.literal("Africa/Cairo"),
  intervals: z.array(z.object({ startsAt: z.iso.datetime(), endsAt: z.iso.datetime() })),
});
export const weeklyCalculatedAvailabilitySchema = z.object({
  timezone: z.literal("Africa/Cairo"),
  window: z.object({ startTime: time, endTime: time }),
  intervals: openingHoursSchema,
});
export const reviewRoomSchema = z.object({ revision: z.number().int().min(1) }).strict();
export const roomParamsSchema = z.object({ roomId: z.string().regex(/^[a-f\d]{24}$/i) });
export const pageQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
  })
  .strict();
export const roomQuerySchema = pageQuerySchema.extend({
  status: z.enum(["active", "archived", "all"]).default("active"),
  q: z.string().trim().max(200).optional(),
});
export const roomDiscoveryQuerySchema = pageQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
});
export const roomSchema = roomFields.extend({
  reservationMode: z.enum(["closed", "all-free", "selected-weekly"]).nullable().optional(),
  reservationHours: openingHoursSchema.optional(),
  locationType: z.enum(["room", "lecture-hall"]).optional(),
  id: z.string(),
  revision: z.number().int(),
  bookable: z.boolean(),
  reviewedAt: z.iso.datetime().nullable(),
  reviewedBy: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  timezone: z.literal("Africa/Cairo"),
});
export const roomPageSchema = z.object({
  items: z.array(roomSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export const discoveryPageSchema = z.object({
  items: z.array(z.object({ label: z.string(), aliases: z.array(z.string()) })),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export const bookingPolicyFieldsSchema = z
  .object({
    incrementMinutes: z.number().int().min(5).max(120),
    maxDurationMinutes: z.number().int().min(5).max(720),
    advanceDays: z.number().int().min(1).max(365),
    maxUpcomingBookings: z.number().int().min(1).max(100),
  })
  .strict();
export const updateBookingPolicySchema = bookingPolicyFieldsSchema
  .extend({ revision: z.number().int().min(0) })
  .strict()
  .refine(
    (value) =>
      value.maxDurationMinutes >= value.incrementMinutes &&
      value.maxDurationMinutes % value.incrementMinutes === 0,
    "Maximum duration must be a positive multiple of the booking increment.",
  );
export const bookingPolicySchema = bookingPolicyFieldsSchema.extend({
  revision: z.number().int(),
  updatedAt: z.iso.datetime().nullable(),
  updatedBy: z.string().nullable(),
});
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
export type RoomView = z.infer<typeof roomSchema>;
export type RoomQuery = z.infer<typeof roomQuerySchema>;
export type PageQuery = z.infer<typeof pageQuerySchema>;
export type RoomDiscoveryQuery = z.infer<typeof roomDiscoveryQuerySchema>;
export type BookingPolicyView = z.infer<typeof bookingPolicySchema>;
export type UpdateBookingPolicyInput = z.infer<typeof updateBookingPolicySchema>;

export function registerRoomsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: {
      description: "Invalid input or room not ready for review",
      content: json(z.object({ message: z.string() })),
    },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Administrator/coordinator role or trusted write origin required" },
    404: { description: "Room not found" },
    409: {
      description: "Room alias already claimed, or stale revision",
      content: json(roomMutationErrorSchema),
    },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "put",
    path: "/api/rooms/{roomId}/permissions",
    summary: "Set repeating booking permissions",
    request: { params: roomParamsSchema, body: { content: json(reservationPermissionSchema) } },
    responses: {
      200: { description: "Updated permissions", content: json(roomSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/{roomId}/calculated-availability",
    summary: "Inspect physical free time regardless of booking permissions",
    request: { params: roomParamsSchema, query: calculatedAvailabilityQuerySchema },
    responses: {
      200: {
        description: "Calculated free intervals",
        content: json(calculatedAvailabilitySchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/{roomId}/weekly-availability",
    summary: "Staff preview of weekly free periods derived from published teaching",
    request: { params: roomParamsSchema },
    responses: {
      200: {
        description: "Weekly free periods within 08:00–18:00 Cairo",
        content: json(weeklyCalculatedAvailabilitySchema),
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator or coordinator access required" },
      404: { description: "Room not found" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms",
    summary: "Staff room catalogue (includes review state)",
    request: { query: roomQuerySchema },
    responses: { 200: { description: "Room page", content: json(roomPageSchema) }, ...errors },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms",
    summary: "Create an unreviewed, unbookable room",
    request: { body: { required: true, content: json(createRoomSchema) } },
    responses: { 201: { description: "Created room", content: json(roomSchema) }, ...errors },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/discovery",
    summary: "Unmapped teaching-room labels for staff review; does not create rooms",
    request: { query: roomDiscoveryQuerySchema },
    responses: {
      200: { description: "Candidate page", content: json(discoveryPageSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/policy",
    summary: "Current booking policy, or initial defaults",
    responses: { 200: { description: "Policy", content: json(bookingPolicySchema) }, ...errors },
  });
  registry.registerPath({
    method: "put",
    path: "/api/rooms/policy",
    summary: "Replace booking policy using its current revision",
    request: { body: { required: true, content: json(updateBookingPolicySchema) } },
    responses: {
      200: { description: "Saved policy", content: json(bookingPolicySchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/rooms/{roomId}",
    summary: "Staff room details",
    request: { params: roomParamsSchema },
    responses: { 200: { description: "Room", content: json(roomSchema) }, ...errors },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/rooms/{roomId}",
    summary: "Edit or archive a room; disables booking until reviewed again",
    request: {
      params: roomParamsSchema,
      body: { required: true, content: json(updateRoomSchema) },
    },
    responses: { 200: { description: "Updated room", content: json(roomSchema) }, ...errors },
  });
  registry.registerPath({
    method: "post",
    path: "/api/rooms/{roomId}/review",
    summary: "Confirm room details and enable booking for an active room with opening hours",
    request: {
      params: roomParamsSchema,
      body: { required: true, content: json(reviewRoomSchema) },
    },
    responses: { 200: { description: "Reviewed room", content: json(roomSchema) }, ...errors },
  });
}
