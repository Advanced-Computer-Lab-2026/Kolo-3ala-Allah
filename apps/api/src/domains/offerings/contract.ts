import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const components = ["lecture", "tutorial", "lab"] as const;
export type SlotComponent = (typeof components)[number];

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const offeringTermQuerySchema = z.object({ academicTermId: objectId });
export const offeringParameterSchema = z.object({ offeringId: objectId });

const courseSummarySchema = z.object({
  code: z.string(),
  name: z.string(),
  creditHours: z.number().nullable(),
  courseType: z.enum(["core", "elective", "huma"]).nullable(),
  faculty: z.string().nullable(),
});

const capacitySummarySchema = z.object({
  maximumCapacity: z.number().int().nonnegative(),
  assignedStudentCount: z.number().int().nonnegative(),
  remainingCapacity: z.number().int().nonnegative(),
});

const eligibleGroupSchema = z.object({
  major: z.string(),
  semester: z.number().int().positive(),
});

const offeringBaseSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  course: courseSummarySchema,
  revision: z.number().int().positive(),
  published: z.boolean(),
  slotCount: z.number().int().nonnegative(),
  ...capacitySummarySchema.shape,
});

export const offeringListItemSchema = offeringBaseSchema;
export type OfferingListItemView = z.infer<typeof offeringListItemSchema>;

export const offeringSlotSchema = z.object({
  id: z.string(),
  component: z.enum(components),
  groupNumber: z.string(),
  sessionNumber: z.number().int().positive(),
  day: z.number().int().min(0).max(6),
  startTime: time,
  endTime: time,
  room: z.string(),
  instructor: z.string().nullable(),
  ...capacitySummarySchema.shape,
});

export const offeringDetailSchema = offeringBaseSchema.extend({
  instructors: z.array(z.string()),
  eligibleGroups: z.array(eligibleGroupSchema),
  slots: z.array(offeringSlotSchema),
});
export type OfferingDetailView = z.infer<typeof offeringDetailSchema>;

export function registerOfferingsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
  const readErrors = {
    400: { description: "Invalid offering identifier or query", content: message },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Administrator role required", content: message },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/offerings",
    summary: "List course offerings for an academic term",
    request: { query: offeringTermQuerySchema },
    responses: {
      200: {
        description: "Course offerings in the selected academic term",
        content: json(z.array(offeringListItemSchema)),
      },
      ...readErrors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/offerings/{offeringId}",
    summary: "View one course offering with all slots",
    request: { params: offeringParameterSchema },
    responses: {
      200: { description: "Course offering details", content: json(offeringDetailSchema) },
      404: { description: "Course offering not found", content: message },
      ...readErrors,
    },
  });
}
