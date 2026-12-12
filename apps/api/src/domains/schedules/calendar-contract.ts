import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { components, offeringDetailSchema } from "../offerings/contract.js";
import { scheduleSummarySchema } from "./contract.js";

const studentSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  studentId: z.string().nullable(),
  studentType: z.enum(["normal-student", "advising-student"]),
});

export const calendarSessionSchema = z.object({
  id: z.string(),
  courseCode: z.string(),
  courseName: z.string(),
  component: z.enum(components),
  groupNumber: z.string(),
  sessionNumber: z.number().int().positive(),
  day: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  room: z.string(),
  instructor: z.string().nullable(),
});

export type CalendarSession = z.infer<typeof calendarSessionSchema>;
export const weeklyScheduleSchema = z.object({
  student: studentSchema,
  availability: z.enum(["available", "no-current-term", "no-schedule", "not-released"]),
  // Null for unreleased drafts: no assignments, course names, issues or timestamps leak.
  schedule: z
    .object({
      id: z.string(),
      revision: z.number().int().positive(),
      kind: z.enum(["standard", "advising"]),
      stage: z.enum(["draft", "review-ready", "processed"]),
      workflow: scheduleSummarySchema,
      groupNumber: z.string().nullable(),
      term: z.object({
        id: z.string(),
        name: z.string(),
        academicYear: z.string(),
        season: z.string(),
        timezone: z.literal("Africa/Cairo"),
        advisingDeadline: z.iso.datetime().optional(),
      }),
      sessions: z.array(calendarSessionSchema),
      daysOff: z.array(z.number().int().min(0).max(6)),
      blockingIssues: z.array(z.string()),
      updatedAt: z.iso.datetime(),
      // Present only for an Advisor or Coordinator viewing an advising draft.
      courses: z
        .array(
          z.object({
            courseCode: z.string(),
            courseName: z.string(),
            mandatory: z.boolean(),
            creditHours: z.number().nullable(),
          }),
        )
        .optional(),
      creditHourSummary: z
        .object({
          selectedHours: z.number().int().nonnegative(),
          allowedHours: z.number().int().nonnegative().nullable(),
          extraHours: z.number().int().nonnegative(),
          remainingHours: z.number().int().nullable(),
        })
        .optional(),
      bachelorProject: z
        .object({
          selectedTerm: z.enum(["winter", "spring"]),
        })
        .optional(),
    })
    .nullable(),
});
export const removeDraftCourseParamsSchema = z.object({
  studentId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid student identifier."),
  courseCode: z
    .string()
    .trim()
    .min(1, "Course code is required.")
    .max(30, "Course code must be at most 30 characters.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9 .+/&-]*$/, "Course code is invalid."),
});
export const removeDraftCourseBodySchema = z.object({
  expectedRevision: z.number().int().positive(),
});
export const eligibleDraftCourseSchema = z.object({
  code: z.string(),
  name: z.string(),
  creditHours: z.number().nullable(),
});
export const addDraftCourseParamsSchema = removeDraftCourseParamsSchema;
export const draftCourseSlotsParamsSchema = removeDraftCourseParamsSchema;
export const removeDraftCourseSlotParamsSchema = removeDraftCourseParamsSchema.extend({
  component: z.enum(components),
});

export const removeDraftCourseSlotBodySchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    offeringRevision: z.number().int().positive(),
  })
  .strict();
export const addDraftCourseBodySchema = z.object({
  courseCode: z
    .string()
    .trim()
    .min(1, "Course code is required.")
    .max(30, "Course code must be at most 30 characters.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9 .+/&-]*$/, "Course code is invalid."),
  expectedRevision: z.number().int().positive(),
});
export const addBachelorProjectBodySchema = z.object({
  selectedTerm: z.enum(["winter", "spring"]),
  expectedRevision: z.number().int().positive(),
});
export const saveDraftScheduleBodySchema = z.object({
  expectedRevision: z.number().int().positive().optional(),
});

export const markScheduleReadyBodySchema = z
  .object({ expectedRevision: z.number().int().positive() })
  .strict();
export const processScheduleBodySchema = z
  .object({ expectedRevision: z.number().int().positive() })
  .strict();
export const reopenScheduleBodySchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();
export type WeeklySchedule = z.infer<typeof weeklyScheduleSchema>;
export const processedScheduleSchema = weeklyScheduleSchema.extend({
  availability: z.literal("available"),
  schedule: weeklyScheduleSchema.shape.schedule.unwrap().extend({ stage: z.literal("processed") }),
});
export type ProcessedSchedule = z.infer<typeof processedScheduleSchema>;
export const studentParameterSchema = z.object({ studentId: z.string().regex(/^[a-f\d]{24}$/i) });
export const draftValidationSchema = z.object({
  studentId: z.string(),
  stage: z.literal("draft"),
  valid: z.boolean(),
  blockingIssues: z.array(z.string()),
});
export type DraftValidation = z.infer<typeof draftValidationSchema>;

export const assignDraftCourseSlotsBodySchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    offeringRevision: z.number().int().positive(),
    slotIds: z
      .array(z.string().trim().min(1).max(200))
      .min(1)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, "Duplicate slots are not allowed."),
  })
  .strict();
export type AssignDraftCourseSlotsBody = z.infer<typeof assignDraftCourseSlotsBodySchema>;

export function registerSchedulesOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
  const errors = {
    400: { description: "Invalid student identifier" },
    401: { description: "Authentication required" },
    403: { description: "Student outside the caller's permitted scope" },
    404: { description: "Student not found" },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
    summary: "Assign complete lecture, tutorial and lab groups to a chosen draft course",
    request: {
      params: draftCourseSlotsParamsSchema,
      body: { content: json(assignDraftCourseSlotsBodySchema) },
    },
    responses: {
      200: {
        description: "Updated draft; seats reserved atomically",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid identifiers, revision or slot selection", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student or draft not found", content: message },
      409: {
        description:
          "Stale draft/offering, already assigned, invalid groups, overlap or no capacity",
        content: message,
      },
    },
  });
  registry.registerPath({
    method: "put",
    path: "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
    summary: "Change assigned lecture, tutorial and lab groups on an advising draft course",
    request: {
      params: draftCourseSlotsParamsSchema,
      body: { content: json(assignDraftCourseSlotsBodySchema) },
    },
    responses: {
      200: {
        description: "Updated draft; released and replacement seats changed atomically",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid identifiers, revision or slot selection", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student or draft not found", content: message },
      409: {
        description:
          "Stale draft/offering, unassigned course, invalid groups, overlap or no capacity",
        content: message,
      },
    },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots/{component}",
    summary: "Remove an assigned lecture, tutorial, or lab group from an advising draft course",
    request: {
      params: removeDraftCourseSlotParamsSchema,
      body: { content: json(removeDraftCourseSlotBodySchema) },
    },
    responses: {
      200: {
        description: "Updated draft; removed group seats released atomically",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid identifiers, component, or revision", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student or draft not found", content: message },
      409: {
        description: "Stale draft/offering, no group assigned, or schedule is not an open draft",
        content: message,
      },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/me",
    summary: "View own current weekly schedule",
    responses: {
      200: {
        description: "Visible schedule or availability state",
        content: json(weeklyScheduleSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/me/export",
    summary: "Download or print own validated processed schedule",
    responses: {
      200: { description: "Current processed schedule", content: json(processedScheduleSchema) },
      401: { description: "Authentication required" },
      403: { description: "Student access required" },
      404: { description: "Student not found" },
      409: { description: "No validated processed schedule is available" },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/students",
    summary: "Students whose schedules staff may view",
    responses: {
      200: { description: "Role-scoped student choices", content: json(z.array(studentSchema)) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/review-ready",
    summary: "Mark a completed and valid advising schedule Ready for Student Review",
    request: {
      params: studentParameterSchema,
      body: { required: true, content: json(markScheduleReadyBodySchema) },
    },
    responses: {
      200: {
        description: "Advising schedule is available to the student for review",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid request or non-advising student", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student, term or draft schedule not found", content: message },
      409: {
        description: "Stale, incomplete, invalid or already released schedule",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/process",
    summary: "Process a valid advising schedule and finalize it",
    request: {
      params: studentParameterSchema,
      body: { required: true, content: json(processScheduleBodySchema) },
    },
    responses: {
      200: {
        description: "Processed advising schedule available for student viewing and export",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid request or non-advising student", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student, term or draft schedule not found", content: message },
      409: {
        description:
          "Schedule is stale, invalid, not review-ready, or blocked by pending requests or unresolved extra-hours decisions",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/reopen",
    summary: "Reopen a processed advising schedule with a reason",
    request: {
      params: studentParameterSchema,
      body: { required: true, content: json(reopenScheduleBodySchema) },
    },
    responses: {
      200: {
        description: "Reopened advising schedule returned to draft and hidden from the student",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid request or non-advising student", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student, term or processed schedule not found", content: message },
      409: { description: "Schedule is stale or is not processed", content: message },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/students/{studentId}/validation",
    summary: "View all validation issues in a draft schedule before processing it",
    request: { params: studentParameterSchema },
    responses: {
      200: {
        description: "Draft schedule validation issues and overall validity",
        content: json(draftValidationSchema),
      },
      400: { description: "Invalid student identifier or not an advising student" },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required or student outside scope" },
      404: { description: "Student, academic term, or draft schedule not found" },
      409: { description: "Schedule is not in draft stage" },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/students/{studentId}",
    summary: "View an authorized student's current weekly schedule",
    request: { params: studentParameterSchema },
    responses: {
      200: {
        description: "Visible schedule or availability state",
        content: json(weeklyScheduleSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/schedules/students/{studentId}/draft-courses/{courseCode}",
    summary: "Remove a non-mandatory course from an advising student's draft schedule",
    request: {
      params: removeDraftCourseParamsSchema,
      body: { content: json(removeDraftCourseBodySchema) },
    },
    responses: {
      200: {
        description: "Updated advising draft schedule",
        content: json(weeklyScheduleSchema),
      },
      400: {
        description: "Invalid student, course code, revision, or a student who is not advising",
      },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required" },
      404: { description: "Advising student, draft schedule, or course was not found" },
      409: {
        description:
          "Mandatory course, schedule is not a draft, stale revision, or assigned seat cannot be released",
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/students/{studentId}/eligible-draft-courses",
    summary: "List eligible non-mandatory courses for an advising student's draft",
    request: { params: studentParameterSchema },
    responses: {
      200: { description: "Eligible courses", content: json(z.array(eligibleDraftCourseSchema)) },
      ...errors,
      409: { description: "A draft advising schedule is not open" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
    summary: "View published slot groups for a chosen course in an advising student's draft",
    request: { params: draftCourseSlotsParamsSchema },
    responses: {
      200: {
        description: "Published offering and slot capacities",
        content: json(offeringDetailSchema),
      },
      400: { description: "Invalid student or student is not advising", content: message },
      401: { description: "Authentication required" },
      403: {
        description: "Advisor or Coordinator access required or student outside scope",
        content: message,
      },
      404: { description: "Student, term, or published offering not found", content: message },
      409: {
        description: "Course is not chosen or the advising schedule is not an open draft",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/draft-courses",
    summary: "Add an eligible non-mandatory course to an advising student's draft schedule",
    request: {
      params: studentParameterSchema,
      body: { content: json(addDraftCourseBodySchema) },
    },
    responses: {
      200: { description: "Updated advising draft schedule", content: json(weeklyScheduleSchema) },
      400: { description: "Invalid student, course, or revision" },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required or student outside scope" },
      404: { description: "Student, draft, course, or offering not found" },
      409: {
        description: "Course is mandatory, already present, ineligible, stale, or unavailable",
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/mandatory-draft-courses",
    summary: "Add a mandatory course to an advising student's draft schedule",
    request: {
      params: studentParameterSchema,
      body: { required: true, content: json(addDraftCourseBodySchema) },
    },
    responses: {
      200: {
        description: "Updated advising schedule",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid course or revision", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student, course, or schedule not found", content: message },
      409: { description: "Course addition conflict", content: message },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/bachelor-project",
    summary: "Add the bachelor project to an eligible advising student's schedule",
    request: {
      params: studentParameterSchema,
      body: { required: true, content: json(addBachelorProjectBodySchema) },
    },
    responses: {
      200: {
        description: "Updated advising schedule",
        content: json(weeklyScheduleSchema),
      },
      400: { description: "Invalid student, term, or revision", content: message },
      401: { description: "Authentication required" },
      403: { description: "Advisor or Coordinator access required", content: message },
      404: { description: "Student, term, or schedule not found", content: message },
      409: {
        description: "Student is ineligible, project already added, or revision conflict",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/schedules/students/{studentId}/draft",
    summary: "Create an open draft schedule for an advising student",
    request: {
      params: studentParameterSchema,
    },
    responses: {
      201: {
        description: "Created open draft schedule",
        content: json(weeklyScheduleSchema),
      },
      400: {
        description: "Invalid student identifier or student is not an advising student",
      },
      401: { description: "Authentication required" },
      403: {
        description: "Advisor or Coordinator access required or student outside permitted scope",
      },
      404: {
        description: "Advising student not found or no current academic term assigned",
      },
      409: {
        description: "A schedule already exists for this student in the current term",
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "put",
    path: "/api/schedules/students/{studentId}/draft",
    summary: "Save an advising student's incomplete schedule as a draft",
    request: {
      params: studentParameterSchema,
      body: { content: json(saveDraftScheduleBodySchema) },
    },
    responses: {
      200: {
        description: "Saved advising draft schedule",
        content: json(weeklyScheduleSchema),
      },
      400: {
        description:
          "Invalid student identifier, expected revision, or a student who is not advising",
      },
      401: { description: "Authentication required" },
      403: {
        description: "Advisor or Coordinator access required or student outside permitted scope",
      },
      404: {
        description: "Advising student or draft schedule was not found",
      },
      409: {
        description: "Schedule is not in draft stage or revision conflict",
      },
      500: { description: "Service unavailable" },
    },
  });
}
