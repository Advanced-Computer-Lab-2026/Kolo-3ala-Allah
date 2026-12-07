import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { pageQuerySchema } from "./contract.js";

const facility = z.string().trim().min(1).max(200);
export const roomAvailabilityQuerySchema = pageQuerySchema.extend({
  date: z.iso
    .date()
    .refine(
      (date) => date >= "2000-01-01" && date <= "2100-12-31",
      "Choose a date between 2000 and 2100.",
    ),
  durationMinutes: z.coerce.number().int().min(1).max(720).default(30),
  attendance: z.coerce.number().int().min(1).max(10000).default(1),
  facilities: z.union([facility, z.array(facility).max(30)]).default([]),
});
export const roomAvailabilitySchema = z.object({
  date: z.iso.date(),
  timezone: z.literal("Africa/Cairo"),
  durationMinutes: z.number().int(),
  items: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      building: z.string(),
      capacity: z.number().int(),
      facilities: z.array(z.string()),
      intervals: z.array(z.object({ startsAt: z.iso.datetime(), endsAt: z.iso.datetime() })),
    }),
  ),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});
export type RoomAvailabilityQuery = z.infer<typeof roomAvailabilityQuerySchema>;
export type RoomAvailabilityView = z.infer<typeof roomAvailabilitySchema>;
export function registerRoomAvailabilityOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
  registry.registerPath({
    method: "get",
    path: "/api/rooms/availability",
    summary: "Student date-specific room availability; search does not reserve a room",
    request: { query: roomAvailabilityQuerySchema },
    responses: {
      200: {
        description: "Public room details and free intervals, with UTC instants",
        content: json(roomAvailabilitySchema),
      },
      400: {
        description: "Invalid query or duration incompatible with current booking policy",
        content: message,
      },
      401: { description: "Unauthenticated or inactive account", content: message },
      403: { description: "Normal or advising student role required", content: message },
      500: { description: "Service unavailable", content: message },
    },
  });
}
