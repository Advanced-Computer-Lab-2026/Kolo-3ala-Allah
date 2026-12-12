import { z } from "zod";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { eventBookingSchema } from "../rooms/hall-request-contract.js";

const mongoIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const titleSchema = z.string().trim().min(1).max(100);
const descriptionSchema = z.string().trim().max(2000);
const instantSchema = z.iso.datetime({ offset: true });

export const MAX_EVENT_ATTENDEES = 2000;
const MAX_EVENT_MINUTES = 24 * 60;

export const eventIdSchema = z.object({ eventId: mongoIdSchema });
export const attendeeParamsSchema = z.object({
  eventId: mongoIdSchema,
  attendeeId: mongoIdSchema,
});

function validWindow(value: {
  startsAt?: string | null | undefined;
  endsAt?: string | null | undefined;
}) {
  if (!value.startsAt && !value.endsAt) return true;
  if (!value.startsAt || !value.endsAt) return false;
  const minutes = (Date.parse(value.endsAt) - Date.parse(value.startsAt)) / 60000;
  return minutes > 0 && minutes <= MAX_EVENT_MINUTES;
}
const windowMessage = "Give a start and an end, with the end after the start and within 24 hours.";

export const createEventSchema = z
  .strictObject({
    title: titleSchema,
    description: descriptionSchema.default(""),
    startsAt: instantSchema.optional(),
    endsAt: instantSchema.optional(),
  })
  .refine(validWindow, { message: windowMessage, path: ["endsAt"] });

export const updateEventSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
  })
  .refine(({ title, description }) => title !== undefined || description !== undefined, {
    message: "Provide a title or description to update.",
  });

export const scheduleEventSchema = z
  .strictObject({
    startsAt: instantSchema.nullable(),
    endsAt: instantSchema.nullable(),
    /** What happens to an active hall request or reservation linked to the event. */
    hall: z.enum(["re-request", "release"]).default("re-request"),
  })
  .refine(validWindow, { message: windowMessage, path: ["endsAt"] });

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

export const attendeeInputSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter the attendee's name.").max(120),
  email: nullableText(200).refine(
    (value) => value === null || z.email().safeParse(value).success,
    "Enter a valid email address.",
  ),
  studentId: nullableText(40),
  present: z.boolean().optional(),
});

export const importAttendeesSchema = z.strictObject({
  mode: z.enum(["append", "replace"]).default("append"),
  attendees: z.array(attendeeInputSchema).min(1).max(MAX_EVENT_ATTENDEES),
});

export const updateAttendeeSchema = z
  .strictObject({
    name: attendeeInputSchema.shape.name.optional(),
    email: attendeeInputSchema.shape.email.optional(),
    studentId: attendeeInputSchema.shape.studentId.optional(),
    present: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide an attendee field to update.",
  });

export const attendeeSchema = z.object({
  id: mongoIdSchema,
  name: z.string(),
  email: z.string().nullable(),
  studentId: z.string().nullable(),
  present: z.boolean(),
});

export const eventSchema = z.object({
  id: mongoIdSchema,
  title: z.string(),
  description: z.string(),
  ownerUserId: z.string(),
  startsAt: z.iso.datetime().nullable(),
  endsAt: z.iso.datetime().nullable(),
  attendeeCount: z.number().int(),
  presentCount: z.number().int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const advisorEventSchema = eventSchema.extend({
  booking: eventBookingSchema,
});
export const eventDetailSchema = advisorEventSchema.extend({
  attendees: z.array(attendeeSchema),
});
export const importAttendeesResultSchema = z.object({
  event: eventDetailSchema,
  added: z.number().int(),
  skipped: z.number().int(),
});

export function registerEventsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid event input" },
    401: { description: "Authentication required" },
    403: {
      description: "Active advisor or club head, and trusted mutation origin, required",
    },
    404: { description: "Owned event not found" },
    409: { description: "Hall booking conflict or attendee limit reached" },
  };
  const eventResponse = {
    description: "Event with attendees",
    content: json(eventDetailSchema),
  };
  registry.registerPath({
    method: "post",
    path: "/api/events",
    summary: "Create an event as an active advisor or club head",
    request: { body: { required: true, content: json(createEventSchema) } },
    responses: { 201: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "get",
    path: "/api/events",
    summary: "List the signed-in organizer's events with their hall booking status",
    responses: {
      200: {
        description: "The organizer's events",
        content: json(z.object({ items: z.array(advisorEventSchema) })),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/events/{eventId}",
    summary: "View one of the signed-in organizer's events",
    request: { params: eventIdSchema },
    responses: { 200: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/events/{eventId}",
    summary: "Edit the title or description of an owned event",
    request: {
      params: eventIdSchema,
      body: { required: true, content: json(updateEventSchema) },
    },
    responses: { 200: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "put",
    path: "/api/events/{eventId}/schedule",
    summary:
      "Assign, move or clear an event's time; an active hall booking is re-requested or released",
    request: {
      params: eventIdSchema,
      body: { required: true, content: json(scheduleEventSchema) },
    },
    responses: { 200: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "post",
    path: "/api/events/{eventId}/attendees",
    summary: "Add or import attendees, skipping duplicates by email or student ID",
    request: {
      params: eventIdSchema,
      body: { required: true, content: json(importAttendeesSchema) },
    },
    responses: {
      200: {
        description: "Import result",
        content: json(importAttendeesResultSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/events/{eventId}/attendees/{attendeeId}",
    summary: "Edit an attendee or mark attendance",
    request: {
      params: attendeeParamsSchema,
      body: { required: true, content: json(updateAttendeeSchema) },
    },
    responses: { 200: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/events/{eventId}/attendees/{attendeeId}",
    summary: "Remove an attendee",
    request: { params: attendeeParamsSchema },
    responses: { 200: eventResponse, ...errors },
  });
}
