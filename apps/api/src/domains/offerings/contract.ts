import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { roomMutationErrorSchema } from "../rooms/conflict-contract.js";
import { academicYearSchema, seasons } from "../terms/contract.js";

export const components = ["lecture", "tutorial", "lab"] as const;
export type SlotComponent = (typeof components)[number];

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const offeringTermQuerySchema = z.object({ academicTermId: objectId });
export const offeringParameterSchema = z.object({ offeringId: objectId });
export const offeringSlotParameterSchema = offeringParameterSchema.extend({
  slotId: z.string().trim().min(1).max(80),
});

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

const academicTermSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.enum(["winter", "spring", "summer"]),
});

const eligibleGroupSchema = z.object({
  major: z.string(),
  semester: z.number().int().positive(),
});

const offeringBaseSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  academicTerm: academicTermSummarySchema.nullable(),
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

export const updateOfferingSlotSchema = z.object({
  id: z.string().trim().min(1, "Slot ID is required.").max(80),
  component: z.enum(components),
  groupNumber: z.string().trim().min(1, "Group number is required."),
  sessionNumber: z
    .number()
    .int("Session must be a whole number.")
    .positive("Session must be at least 1."),
  day: createOfferingSlotSchema.shape.day,
  startTime: slotTime,
  endTime: slotTime,
  room: createOfferingSlotSchema.shape.room,
  instructor: z.string().trim().min(1, "Instructor name cannot be empty.").nullable().optional(),
  maximumCapacity: createOfferingSlotSchema.shape.maximumCapacity,
});

const updateOfferingFieldsSchema = z.object({
  expectedRevision: z.number().int().positive().optional(),
  published: z.boolean().optional(),
  instructors: createOfferingSchema.shape.instructors.optional(),
  eligibleGroups: createOfferingSchema.shape.eligibleGroups.optional(),
  slots: z.array(updateOfferingSlotSchema).optional(),
});

export const updateOfferingSchema = updateOfferingFieldsSchema
  .refine(
    (changes) =>
      Object.entries(changes).some(
        ([key, value]) => key !== "expectedRevision" && value !== undefined,
      ),
    "Provide at least one offering field to update.",
  )
  .superRefine((changes, context) => {
    const slots = changes.slots;
    if (!slots) return;
    const ids = new Set<string>();
    for (const [index, slot] of slots.entries()) {
      if (ids.has(slot.id))
        context.addIssue({
          code: "custom",
          path: ["slots", index, "id"],
          message: "Slot IDs must be unique within an offering.",
        });
      ids.add(slot.id);
      if (slot.endTime <= slot.startTime)
        context.addIssue({
          code: "custom",
          path: ["slots", index, "endTime"],
          message: "End time must follow start time.",
        });
    }
  });
export type UpdateOfferingInput = z.infer<typeof updateOfferingSchema>;

export const offeringPublicationSchema = z.object({
  published: z.boolean({ error: "Choose whether the offering is published." }),
});
export type OfferingPublicationInput = z.infer<typeof offeringPublicationSchema>;

export const duplicateOfferingsSchema = z.object({
  sourceAcademicYear: academicYearSchema,
  sourceSeason: z.enum(seasons),
  targetAcademicTermId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid academic term identifier."),
});
export type DuplicateOfferingsInput = z.infer<typeof duplicateOfferingsSchema>;

const duplicationTermSchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.enum(seasons),
});

const duplicationConflictSchema = z.object({
  kind: z.enum(["room", "instructor", "group"]),
  message: z.string(),
  courseCode: z.string(),
  slotId: z.string(),
  component: z.enum(components),
  groupNumber: z.string(),
  conflictingCourseCode: z.string(),
  conflictingSlotId: z.string(),
  conflictingComponent: z.enum(components),
  conflictingGroupNumber: z.string(),
});

export const duplicateOfferingsResultSchema = z.object({
  sourceTerm: duplicationTermSchema,
  targetTerm: duplicationTermSchema,
  copied: z.array(
    z.object({
      offeringId: z.string(),
      courseCode: z.string(),
      conflicts: z.array(duplicationConflictSchema),
    }),
  ),
  skipped: z.array(
    z.object({
      courseCode: z.string(),
      reason: z.literal("already-exists"),
    }),
  ),
});
export type DuplicateOfferingsResult = z.infer<typeof duplicateOfferingsResultSchema>;

export function registerOfferingsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(roomMutationErrorSchema);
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
        description: "Duplicate course offering or overlapping term resource booking",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/offerings/duplications",
    summary: "Duplicate course offerings from a previous term into an existing target term",
    request: { body: { required: true, content: json(duplicateOfferingsSchema) } },
    responses: {
      200: {
        description:
          "Unpublished draft copies, courses skipped because they already exist, and flagged room or instructor conflicts",
        content: json(duplicateOfferingsResultSchema),
      },
      400: {
        description:
          "Invalid year, season or target term, missing source or target term, or a source that is not a previous term",
        content: message,
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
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
  registry.registerPath({
    method: "patch",
    path: "/api/offerings/{offeringId}",
    summary: "Update a course offering and its weekly slots",
    request: {
      params: offeringParameterSchema,
      body: { required: true, content: json(updateOfferingSchema) },
    },
    responses: {
      200: { description: "Updated course offering details", content: json(offeringDetailSchema) },
      400: { description: "Invalid offering identifier or offering data", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course offering not found", content: message },
      409: {
        description: "The offering changed concurrently or the update would invalidate schedules",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/offerings/{offeringId}/publication",
    summary: "Publish or unpublish a course offering",
    request: {
      params: offeringParameterSchema,
      body: { required: true, content: json(offeringPublicationSchema) },
    },
    responses: {
      200: {
        description: "Course offering with its publication state",
        content: json(offeringDetailSchema),
      },
      400: { description: "Invalid offering identifier or publication state", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course offering not found", content: message },
      409: {
        description:
          "The offering changed concurrently, or unpublishing would invalidate an active or processed schedule",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/offerings/{offeringId}",
    summary: "Delete a course offering with no assigned students",
    request: { params: offeringParameterSchema },
    responses: {
      204: { description: "Course offering deleted" },
      400: { description: "Invalid offering identifier", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course offering not found", content: message },
      409: { description: "Offering still has assigned students or schedules", content: message },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/offerings/{offeringId}/slots/{slotId}",
    summary: "Delete one lecture, tutorial or lab slot with no assigned students",
    request: { params: offeringSlotParameterSchema },
    responses: {
      200: { description: "Updated course offering details", content: json(offeringDetailSchema) },
      400: { description: "Invalid offering or slot identifier", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course offering or slot not found", content: message },
      409: { description: "Slot still has assigned students or schedules", content: message },
      500: { description: "Service unavailable" },
    },
  });
}
