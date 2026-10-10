import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  advisingReasons,
  advisorOptionsSchema,
  rosterSchema,
  studentDetailsSchema,
} from "../accounts/contract.js";
import { advisingScheduleStatuses } from "../schedules/contract.js";
import { json, accountErrorResponses as errors } from "../accounts/contract-responses.js";

const academicCourseSchema = z.object({
  code: z.string(),
  name: z.string(),
  creditHours: z.number().nullable(),
});
const remainingCourseSchema = academicCourseSchema.extend({
  prerequisites: z.array(z.string()),
  offeringSeasons: z.array(z.enum(["winter", "spring", "summer"])),
});
export const academicHistorySchema = z.object({
  student: z.object({
    id: z.string(),
    fullName: z.string(),
    studentId: z.string(),
    advisor: z.object({ id: z.string(), fullName: z.string(), email: z.email() }).nullable(),
    major: z.string().nullable(),
    gpa: z.number().nullable(),
    completedHours: z.number(),
    currentSemester: z.number().int().positive(),
  }),
  completedCourses: z.array(academicCourseSchema.extend({ grade: z.string() })),
  currentCourses: z.array(academicCourseSchema),
  remainingCourses: z.array(remainingCourseSchema),
});
export type AcademicHistory = z.infer<typeof academicHistorySchema>;

export const advisingStudentsSchema = rosterSchema;
/** Request types an advising student can currently have pending; extend as request workflows are built. */
export const pendingRequestTypes = ["mandatory-course-removal"] as const;
export type PendingRequestType = (typeof pendingRequestTypes)[number];
export const advisingStudentsQuerySchema = z.object({
  q: z
    .string("Invalid advising student search.")
    .trim()
    .max(100, "Invalid advising student search.")
    .optional(),
  assignedAdvisorId: z
    .string("Select a valid advisor.")
    .regex(/^[a-f\d]{24}$/i, "Select a valid advisor.")
    .optional(),
  major: z
    .string("Select a valid major.")
    .trim()
    .min(1, "Select a valid major.")
    .max(100, "Select a valid major.")
    .optional(),
  advisingReason: z.enum(advisingReasons, "Select a valid advising reason.").optional(),
  scheduleStatus: z.enum(advisingScheduleStatuses, "Select a valid schedule status.").optional(),
  pendingRequestType: z
    .enum(pendingRequestTypes, "Select a valid pending-request type.")
    .optional(),
});
export type AdvisingStudentsQuery = z.infer<typeof advisingStudentsQuerySchema>;
export const advisingStudentFilterOptionsSchema = z.object({
  advisors: advisorOptionsSchema,
  majors: z.array(z.string()),
  advisingReasons: z.array(z.enum(advisingReasons)),
  scheduleStatuses: z.array(z.enum(advisingScheduleStatuses)),
  pendingRequestTypes: z.array(z.enum(pendingRequestTypes)),
});
export type AdvisingStudentFilterOptions = z.infer<typeof advisingStudentFilterOptionsSchema>;
export const mandatoryCourseCandidateSchema = z.object({
  courseCode: z.string(),
  courseName: z.string().nullable(),
  creditHours: z.number().nullable(),
  courseType: z.enum(["core", "elective", "huma"]).nullable(),
  sourceStatuses: z.array(z.enum(["failed", "unattended"])),
  latestAcademicTermLabel: z.string().nullable(),
  latestGrade: z.string().nullable(),
  mandatory: z.literal(true),
});
export const mandatoryCourseCandidatesSchema = z.object({
  studentId: z.string(),
  candidates: z.array(mandatoryCourseCandidateSchema),
});

export function registerAdvisingOpenApi(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/api/advising/academic-history/{id}",
    tags: ["Advising"],
    summary: "View an advising student's academic history",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: "Academic history grouped by course progress",
        content: json(academicHistorySchema),
      },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/advising/students/{id}/mandatory-course-candidates",
    tags: ["Advising"],
    summary: "View failed and unattended courses as mandatory-course candidates",
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description:
          "Failed and unattended courses that remain mandatory unless an approved removal applies",
        content: json(mandatoryCourseCandidatesSchema),
      },
      404: { description: "Advising student not found" },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/advising/students/{id}",
    tags: ["Advising"],
    summary: "View an advising student's academic and advising details",
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description: "Academic and advising details of the selected advising student",
        content: json(studentDetailsSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/advising/students",
    tags: ["Advising"],
    summary: "List, search and filter all advising students for Advisors",
    description:
      "Selected filters are combined; a student must match every one. Omitted filters match all advising students.",
    request: { query: advisingStudentsQuerySchema },
    responses: {
      200: {
        description: "Advising students with advisors and workflow status",
        content: json(advisingStudentsSchema),
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/advising/student-filter-options",
    tags: ["Advising"],
    summary: "Values Advisors can use to filter advising students",
    responses: {
      200: {
        description:
          "Advisors, majors, advising reasons, schedule statuses and pending-request types",
        content: json(advisingStudentFilterOptionsSchema),
      },
      ...errors,
    },
  });
}
