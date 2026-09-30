import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { roles } from "./policy.js";
import { scheduleSummarySchema } from "../schedules/contract.js";

export { roles } from "./policy.js";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email())
  .refine((value) => /^[^@\s]+@(student\.)?guc\.edu\.eg$/.test(value), "Use your GUC email.");
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export const resetSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(128),
});
export const sessionSchema = z.object({
  user: z.object({ id: z.string(), name: z.string(), email: z.email(), role: z.enum(roles) }),
});
export const profileSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.email(),
  role: z.enum(roles),
  student: z
    .object({
      studentType: z.enum(["normal-student", "advising-student"]),
      studentId: z.string().nullable(),
      faculty: z.string().nullable(),
      major: z.string().nullable(),
      currentSemester: z.number().int().positive().nullable(),
      academicStanding: z.enum(["good-academic-standing", "probation"]).nullable(),
      assignedAdvisor: z
        .object({ id: z.string(), fullName: z.string(), email: z.email() })
        .nullable(),
      schedule: scheduleSummarySchema,
    })
    .nullable(),
});

export const rosterStudentSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.email(),
  studentType: z.enum(["normal-student", "advising-student"]),
  studentId: z.string().nullable(),
  major: z.string().nullable(),
  currentSemester: z.number().int().positive().nullable(),
  academicStanding: z.enum(["good-academic-standing", "probation"]).nullable().optional(),
  assignedAdvisor: z.object({ id: z.string(), fullName: z.string(), email: z.email() }).nullable(),
  schedule: scheduleSummarySchema,
});
export const rosterSchema = z.array(rosterStudentSchema);
export const rosterQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
});
export const studentDetailsSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.email(),
  studentType: z.enum(["normal-student", "advising-student"]),
  studentId: z.string().nullable(),
  faculty: z.string().nullable(),
  major: z.string().nullable(),
  currentSemester: z.number().int().positive().nullable(),
  academicStanding: z.enum(["good-academic-standing", "probation"]).nullable(),
  gpa: z.number().nullable(),
  studyGroup: z.string().nullable(),
  enrollmentStatus: z.enum(["active", "inactive"]).nullable(),
  assignedAdvisor: z.object({ id: z.string(), fullName: z.string(), email: z.email() }).nullable(),
  advisingReasons: z.array(z.string()),
  schedule: scheduleSummarySchema,
});

export function registerAccountsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: {
      description: "Invalid request or OTP",
      content: json(z.object({ message: z.string(), code: z.string().optional() })),
    },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Untrusted request origin or exhausted OTP attempts" },
    429: { description: "Too many attempts" },
    500: { description: "Service unavailable" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/accounts/profile",
    summary: "Role-specific profile of the current account only",
    responses: { 200: { description: "Own profile", content: json(profileSchema) }, ...errors },
  });
  registry.registerPath({
    method: "get",
    path: "/api/accounts/session",
    summary: "Current active authenticated account",
    responses: {
      200: { description: "Authenticated account", content: json(sessionSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/accounts/students",
    summary: "List of all students and their workflow status (Admin/Coordinator only)",
    request: { query: rosterQuerySchema },
    responses: {
      200: { description: "List of students", content: json(rosterSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/accounts/students/{id}",
    summary: "Detailed student record for Coordinator and Administrator",
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: { description: "Student details", content: json(studentDetailsSchema) },
      404: { description: "Student not found" },
      ...errors,
    },
  });
  for (const [path, schema, response] of [
    [
      "/api/auth/sign-in/email",
      loginSchema,
      z.object({
        redirect: z.boolean(),
        token: z.string(),
        user: z.object({ id: z.string(), name: z.string(), email: z.string() }).passthrough(),
      }),
    ],
    [
      "/api/auth/email-otp/request-password-reset",
      z.object({ email: emailSchema }),
      z.object({ success: z.boolean() }),
    ],
    ["/api/auth/email-otp/reset-password", resetSchema, z.object({ success: z.boolean() })],
    ["/api/auth/sign-out", z.object({}), z.object({ success: z.boolean() })],
  ] as const) {
    registry.registerPath({
      method: "post",
      path,
      request: { body: { content: json(schema) } },
      responses: { 200: { description: "Successful request", content: json(response) }, ...errors },
    });
  }
}
