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

const slotTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour HH:MM time.");

// Slot ids, session numbers and assigned-student counts are system-owned and never accepted here.
export const createOfferingSlotSchema = z
  .object({
    component: z.enum(components),
    groupNumber: z.string().trim().min(1, "Group number is required."),
    day: z
      .number()
      .int("Day must be a whole number.")
      .min(0, "Day must be between Sunday (0) and Saturday (6).")
      .max(6, "Day must be between Sunday (0) and Saturday (6)."),
    startTime: slotTime,
    endTime: slotTime,
    room: z.string().trim().min(1, "Room is required."),
    maximumCapacity: z
      .number()
      .int("Maximum capacity must be a whole number.")
      .min(1, "Maximum capacity must be at least 1."),
  })
  .refine((slot) => slot.startTime < slot.endTime, {
    message: "A slot must start before it ends.",
    path: ["endTime"],
  });
export type CreateOfferingSlotInput = z.infer<typeof createOfferingSlotSchema>;

export const createOfferingSchema = z.object({
  academicTermId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid academic term identifier."),
  courseCode: z.string().trim().min(1, "Select a catalogue course."),
  instructors: z
    .array(z.string().trim().min(1, "Instructor name cannot be empty."))
    .min(1, "Assign at least one instructor."),
  eligibleGroups: z
    .array(
      z.object({
        major: z.string().trim().min(1, "Eligible major is required."),
        semester: z
          .number()
          .int("Eligible semester must be an integer.")
          .min(1, "Eligible semester must be between 1 and 10.")
          .max(10, "Eligible semester must be between 1 and 10."),
      }),
    )
    .min(1, "Add at least one eligible major/semester group."),
  published: z.boolean(),
  slots: z
    .array(createOfferingSlotSchema)
    .min(1, "Add at least one lecture, tutorial or lab group."),
});
export type CreateOfferingInput = z.infer<typeof createOfferingSchema>;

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
    method: "post",
    path: "/api/offerings",
    summary: "Create a course offering with its lecture, tutorial and lab slots",
    request: { body: { required: true, content: json(createOfferingSchema) } },
    responses: {
      201: { description: "Created course offering", content: json(offeringDetailSchema) },
      400: {
        description: "Invalid offering data, or the course or academic term does not exist",
        content: message,
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      409: {
        description: "The course already has an offering in this academic term",
        content: message,
      },
      500: { description: "Service unavailable" },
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
