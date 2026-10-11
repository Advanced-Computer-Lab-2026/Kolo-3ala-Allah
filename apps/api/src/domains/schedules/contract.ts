import { z } from "zod";
import { offeringDetailSchema } from "../offerings/contract.js";
import { academicTermSchema } from "../terms/contract.js";

export const normalScheduleActions = [
  "schedule-assigned",
  "swap-request-open",
  "swap-completed",
  "swap-withdrawn",
  "swap-expired",
] as const;
export const advisingScheduleActions = [
  "draft",
  "ready-for-student-review",
  "change-request-pending",
  "pending-approval",
  "awaiting-payment-choice",
  "deferred-to-next-installment",
  "ready-to-process",
  "processed",
  "reopened",
] as const;
export const scheduleStatuses = [
  "not-assigned",
  "not-started",
  ...normalScheduleActions,
  ...advisingScheduleActions,
] as const;
export const advisingScheduleStatuses = ["not-started", ...advisingScheduleActions] as const;
export type StudentType = "normal-student" | "advising-student";
export type ScheduleAction =
  | (typeof normalScheduleActions)[number]
  | (typeof advisingScheduleActions)[number];

export const scheduleSummarySchema = z.object({
  status: z.enum(scheduleStatuses),
  blockingStep: z.string().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type ScheduleSummary = z.infer<typeof scheduleSummarySchema>;

export const scheduleDays = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
] as const;

export const slotTypes = ["lecture", "tutorial", "lab"] as const;

export const scheduleSlotSchema = z.object({
  type: z.enum(slotTypes),
  groupNumber: z.string(),
  sessionNumber: z.number().int().positive(),
  day: z.enum(scheduleDays),
  startTime: z.string(),
  endTime: z.string(),
  room: z.string(),
  instructor: z.string().nullable().default(null),
});
export type ScheduleSlot = z.infer<typeof scheduleSlotSchema>;

export const registeredCourseSchema = z.object({
  courseCode: z.string(),
  courseTitle: z.string(),
  creditHours: z.number().int().positive(),
  courseType: z.enum(["core", "elective", "huma"]).default("core"),
  lecture: scheduleSlotSchema.nullable().default(null),
  tutorial: scheduleSlotSchema.nullable().default(null),
  lab: scheduleSlotSchema.nullable().default(null),
  slots: z.array(scheduleSlotSchema).default([]),
});
export type RegisteredCourse = z.infer<typeof registeredCourseSchema>;

export const studentScheduleViewSchema = z.object({
  studentUserId: z.string(),
  studentId: z.string().nullable(),
  studentName: z.string(),
  studentRole: z.enum(["normal-student", "advising-student"]),
  academicTermId: z.string(),
  scheduleGroupId: z.string().nullable(),
  status: z.enum(scheduleStatuses),
  totalCreditHours: z.number().int().nonnegative(),
  registeredCourses: z.array(registeredCourseSchema),
});

export const assignStandardScheduleGroupSchema = z.object({
  studentUserId: z.string().min(1),
  academicTermId: z.string().min(1),
  groupNumber: z.string().min(1),
});

export const standardScheduleTemplateAssignmentSchema = z.object({
  courseCode: z.string().trim().min(1),
  offeringRevision: z.number().int().positive(),
  slotIds: z.array(z.string().trim().min(1)),
});

export const assignedStandardScheduleSchema = z.object({
  _id: z.string(),
  studentUserId: z.string(),
  academicTermId: z.string(),
  kind: z.literal("standard"),
  revision: z.number().int().positive(),
  standardTemplateId: z.string().nullable(),
  groupNumber: z.string().nullable(),
  requiredCourseCodes: z.array(z.string()),
  assignments: z.array(
    z.object({
      courseCode: z.string(),
      offeringRevision: z.number().int().positive(),
      slotIds: z.array(z.string()),
    }),
  ),
  validation: z.object({
    revision: z.number().int().positive().nullable(),
    checkedAt: z.iso.datetime().nullable(),
    checkedBy: z.string().nullable(),
    blockingIssues: z.array(z.string()),
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const standardScheduleTemplateSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  major: z.string(),
  semester: z.number().int().positive(),
  groupNumber: z.string(),
  published: z.boolean(),
  assignments: z.array(standardScheduleTemplateAssignmentSchema),
});

export const updateStandardScheduleTemplateSchema = z.object({
  academicTermId: z.string().trim().min(1),
  major: z.string().trim().min(1),
  semester: z.number().int().positive(),
  groupNumber: z.string().trim().min(1),
  assignments: z.array(standardScheduleTemplateAssignmentSchema),
});

export const standardScheduleTemplatesSchema = z.array(standardScheduleTemplateSchema);

export const createStandardScheduleTemplateSchema = z.strictObject({
  academicTermId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid academic term."),
  major: z.enum(["CS", "DMET"]),
  semester: z.number().int().min(1).max(10),
  groupNumber: z.string().trim().min(1, "Study group is required.").max(80),
  assignments: z.array(standardScheduleTemplateAssignmentSchema).min(1, "Add at least one course."),
});
export const templateCreationOptionsQuerySchema = createStandardScheduleTemplateSchema
  .pick({
    academicTermId: true,
    major: true,
  })
  .extend({ semester: z.coerce.number().int().min(1).max(10) })
  .partial()
  .refine(
    (query) =>
      Object.keys(query).length === 0 ||
      (query.academicTermId !== undefined &&
        query.major !== undefined &&
        query.semester !== undefined),
    "Select an academic term, major and semester together.",
  );
export const templateCreationOptionsSchema = z.object({
  terms: z.array(academicTermSchema),
  offerings: z.array(offeringDetailSchema),
});

export type StudentScheduleView = z.infer<typeof studentScheduleViewSchema>;

export function registerSchedulesOpenApi(
  registry: import("@asteasolutions/zod-to-openapi").OpenAPIRegistry,
) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: {
      description: "Invalid request parameters",
      content: json(z.object({ message: z.string() })),
    },
    401: { description: "Authentication required" },
    403: {
      description: "Forbidden access or draft schedule not ready for student review",
      content: json(z.object({ message: z.string(), code: z.string().optional() })),
    },
    404: {
      description: "Schedule or registered course not found",
      content: json(z.object({ message: z.string() })),
    },
    500: { description: "Service unavailable" },
  };

  registry.registerPath({
    method: "get",
    path: "/api/schedules/my-schedule",
    summary: "Current student's registered courses and schedule details",
    responses: {
      200: {
        description: "Student's registered courses and timetable details",
        content: json(studentScheduleViewSchema),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/schedules/my-schedule/courses/{courseCode}",
    summary: "Selected registered course lecture, tutorial and lab details",
    request: {
      params: z.object({
        courseCode: z.string(),
      }),
    },
    responses: {
      200: {
        description: "Assigned lecture, tutorial and lab details for the selected course",
        content: json(registeredCourseSchema),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/schedules/standard-group",
    summary: "Assign or reassign a normal student to a published standard schedule group",
    request: {
      body: { required: true, content: json(assignStandardScheduleGroupSchema) },
    },
    responses: {
      200: {
        description: "Assigned standard student schedule",
        content: json(assignedStandardScheduleSchema),
      },
      400: {
        description: "Student or published group assignment is invalid",
        content: json(z.object({ message: z.string() })),
      },
      401: { description: "Authentication required" },
      403: { description: "Coordinator access required" },
      404: {
        description: "Student or published standard schedule group not found",
        content: json(z.object({ message: z.string() })),
      },
      409: {
        description: "No seat is available in one or more assigned group slots",
        content: json(z.object({ message: z.string() })),
      },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/schedules/standard-templates",
    summary: "List standard schedule templates for Coordinator editing",
    responses: {
      200: {
        description: "Standard schedule templates",
        content: json(standardScheduleTemplatesSchema),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/schedules/standard-templates",
    summary: "Update a standard schedule template by term, major, semester and study group",
    request: { body: { content: json(updateStandardScheduleTemplateSchema) } },
    responses: {
      200: {
        description: "Updated standard schedule template",
        content: json(standardScheduleTemplateSchema),
      },
      409: {
        description: "The template is assigned to students and must be reassigned before editing",
        content: json(z.object({ message: z.string() })),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/schedules/standard-templates",
    summary: "Create a valid published standard schedule template for normal students",
    request: { body: { required: true, content: json(createStandardScheduleTemplateSchema) } },
    responses: {
      201: {
        description: "Created published standard template",
        content: json(standardScheduleTemplateSchema),
      },
      409: {
        description: "This term, major, semester and study group already has a template",
        content: json(z.object({ message: z.string() })),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/standard-templates/creation-options",
    summary:
      "Academic terms and published eligible course/teaching group choices for template creation",
    request: { query: templateCreationOptionsQuerySchema },
    responses: {
      200: {
        description: "Template creation choices",
        content: json(templateCreationOptionsSchema),
      },
      ...errors,
    },
  });
}
