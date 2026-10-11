import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const courseTypes = ["core", "elective", "huma"] as const;
export const courseSeasons = ["winter", "spring", "summer"] as const;
export const courseParameterSchema = z.object({
  courseId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid course identifier."),
});

export const requiredSessionsSchema = z.object({
  lecture: z
    .number()
    .int("Lecture count must be an integer.")
    .min(0, "Lecture count cannot be negative."),
  tutorial: z
    .number()
    .int("Tutorial count must be an integer.")
    .min(0, "Tutorial count cannot be negative."),
  lab: z.number().int("Lab count must be an integer.").min(0, "Lab count cannot be negative."),
});
export type RequiredSessionsInput = z.infer<typeof requiredSessionsSchema>;

const prerequisiteCodesSchema = z.array(
  z.string().trim().min(1, "Prerequisite code cannot be empty."),
);

export const createCourseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Course code is required.")
    .max(30, "Course code must be at most 30 characters."),
  name: z
    .string()
    .trim()
    .min(1, "Course name is required.")
    .max(120, "Course name must be at most 120 characters."),
  creditHours: z
    .number()
    .min(0, "Credit hours must be at least 0.")
    .max(30, "Credit hours cannot exceed 30."),
  courseType: z.enum(courseTypes),
  faculty: z
    .string()
    .trim()
    .min(1, "Faculty is required.")
    .max(50, "Faculty name must be at most 50 characters."),
  majors: z
    .array(z.string().trim().min(1, "Major name cannot be empty."))
    .min(1, "At least one major must be specified."),
  recommendedSemesters: z
    .array(
      z
        .number()
        .int("Recommended semester must be an integer.")
        .min(1, "Recommended semester must be between 1 and 10.")
        .max(10, "Recommended semester must be between 1 and 10."),
    )
    .min(1, "At least one recommended semester must be specified."),
  offeringSeasons: z
    .array(z.enum(courseSeasons))
    .min(1, "At least one offering season must be specified."),
  prerequisites: prerequisiteCodesSchema.default([]),
  requiredSessions: requiredSessionsSchema.nullable().optional(),
});
export type CreateCourseInput = z.infer<typeof createCourseSchema>;

// Prerequisites carry no default here so an omitted field never clears stored prerequisites.
// Cross-field and catalogue rules are checked by the service against the merged, final course.
export const updateCourseSchema = createCourseSchema
  .extend({ prerequisites: prerequisiteCodesSchema })
  .partial()
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    "Provide at least one course field to update.",
  );
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const courseViewSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  creditHours: z.number().nullable(),
  courseType: z.enum(courseTypes),
  faculty: z.string(),
  majors: z.array(z.string()),
  recommendedSemesters: z.array(z.number()),
  offeringSeasons: z.array(z.enum(courseSeasons)),
  prerequisites: z.array(z.string()),
  requiredSessions: requiredSessionsSchema.nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type CourseView = z.infer<typeof courseViewSchema>;

export const courseImportPreviewRequestSchema = z.object({ csv: z.string() });
export const courseImportRequestSchema = courseImportPreviewRequestSchema.extend({
  previewToken: z.string().min(1),
});
export const courseImportIssueSchema = z.object({
  row: z.number(),
  field: z.string(),
  message: z.string(),
});
export const courseImportRowSchema = z.object({
  row: z.number(),
  code: z.string(),
  action: z.enum(["create", "update"]),
  changes: z.array(z.object({ field: z.string(), before: z.unknown(), after: z.unknown() })),
});
export const courseImportPreviewSchema = z.object({
  valid: z.boolean(),
  createCount: z.number(),
  updateCount: z.number(),
  rows: z.array(courseImportRowSchema),
  errors: z.array(courseImportIssueSchema),
  previewToken: z.string().nullable(),
});
export const courseImportResultSchema = z.object({ created: z.number(), updated: z.number() });

export function registerCoursesOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));

  registry.registerPath({
    method: "get",
    path: "/api/courses/import/template",
    summary: "Download the course CSV template (administrator only)",
    responses: {
      200: {
        description: "Header-only UTF-8 CSV template",
        content: { "text/csv": { schema: z.string() } },
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role required", content: message },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/courses/import/preview",
    summary: "Validate and preview a course CSV without writing data",
    request: { body: { required: true, content: json(courseImportPreviewRequestSchema) } },
    responses: {
      200: {
        description: "Import actions, differences and row-level errors",
        content: json(courseImportPreviewSchema),
      },
      400: { description: "Invalid request", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      413: { description: "Request body exceeds the upload limit", content: message },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/courses/import",
    summary: "Atomically create and update courses from an approved CSV preview",
    request: { body: { required: true, content: json(courseImportRequestSchema) } },
    responses: {
      200: { description: "Committed import counts", content: json(courseImportResultSchema) },
      400: { description: "Invalid CSV or request", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      409: {
        description: "Expired or stale preview, concurrent edit or duplicate code",
        content: message,
      },
      413: { description: "Request body exceeds the upload limit", content: message },
      503: { description: "Transaction or uniqueness index unavailable", content: message },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/courses",
    summary: "Create a course in the course catalogue",
    request: { body: { required: true, content: json(createCourseSchema) } },
    responses: {
      201: { description: "Created course catalogue entry", content: json(courseViewSchema) },
      400: { description: "Invalid course data or nonexistent prerequisites", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      409: { description: "A course with this code already exists", content: message },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/courses",
    summary: "List courses in the course catalogue",
    responses: {
      200: { description: "Course catalogue entries", content: json(z.array(courseViewSchema)) },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Forbidden" },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/courses/{courseId}",
    summary: "Update a course in the course catalogue",
    request: {
      params: courseParameterSchema,
      body: { required: true, content: json(updateCourseSchema) },
    },
    responses: {
      200: { description: "Updated course catalogue entry", content: json(courseViewSchema) },
      400: {
        description: "Invalid course identifier, course data or prerequisites",
        content: message,
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course catalogue entry not found", content: message },
      409: {
        description:
          "Duplicate course code, code still referenced by prerequisites, offerings or schedules, or the course changed concurrently",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/courses/{courseId}",
    summary: "Delete a course from the course catalogue",
    request: { params: courseParameterSchema },
    responses: {
      204: { description: "Course catalogue entry deleted" },
      400: { description: "Invalid course identifier", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Course catalogue entry not found", content: message },
      409: {
        description:
          "Course has a prerequisite dependency or is referenced by an offering or schedule",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
}
