import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { rosterSchema, studentDetailsSchema } from "../accounts/contract.js";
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
export const advisingStudentsQuerySchema = z.object({ q: z.string().trim().max(100).optional() });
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
    summary: "List all advising students for Advisors",
    request: { query: advisingStudentsQuerySchema },
    responses: {
      200: {
        description: "All advising students with advisors and workflow status",
        content: json(advisingStudentsSchema),
      },
      ...errors,
    },
  });
}
