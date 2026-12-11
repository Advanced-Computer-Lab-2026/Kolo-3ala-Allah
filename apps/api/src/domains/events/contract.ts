import { z } from "zod";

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
