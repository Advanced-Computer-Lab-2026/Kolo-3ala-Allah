import { z } from "zod";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { eventBookingSchema } from "../rooms/hall-request-contract.js";

const mongoIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const titleSchema = z.string().trim().min(1).max(100);
const descriptionSchema = z.string().trim().max(500);

export const eventIdSchema = z.object({ eventId: mongoIdSchema });

export const createEventSchema = z.strictObject({
  title: titleSchema,
  description: descriptionSchema.default(""),
});

export const updateEventSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
  })
  .refine(({ title, description }) => title !== undefined || description !== undefined, {
    message: "Provide a title or description to update.",
  });

export const eventSchema = z.object({
  id: mongoIdSchema,
  title: z.string(),
  description: z.string(),
  ownerUserId: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const advisorEventSchema = eventSchema.extend({ booking: eventBookingSchema });

export function registerEventsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid event input" },
    401: { description: "Authentication required" },
    403: { description: "Active advisor or trusted mutation origin required" },
    404: { description: "Owned event not found" },
  };
  const eventResponse = { description: "Advisor event", content: json(advisorEventSchema) };
  registry.registerPath({
    method: "post",
    path: "/api/events",
    summary: "Create an event as an active advisor",
    request: { body: { required: true, content: json(createEventSchema) } },
    responses: { 201: eventResponse, ...errors },
  });
  registry.registerPath({
    method: "get",
    path: "/api/events",
    summary: "List the signed-in advisor's events with their hall booking status",
    responses: {
      200: {
        description: "The advisor's events",
        content: json(z.object({ items: z.array(advisorEventSchema) })),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/events/{eventId}",
    summary: "View one of the signed-in advisor's events",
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
}
