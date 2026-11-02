import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { components } from "../offerings/contract.js";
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
    })
    .nullable(),
});
export type WeeklySchedule = z.infer<typeof weeklyScheduleSchema>;
export const processedScheduleSchema = weeklyScheduleSchema.extend({
  availability: z.literal("available"),
  schedule: weeklyScheduleSchema.shape.schedule.unwrap().extend({ stage: z.literal("processed") }),
});
export type ProcessedSchedule = z.infer<typeof processedScheduleSchema>;
export const studentParameterSchema = z.object({ studentId: z.string().regex(/^[a-f\d]{24}$/i) });

export function registerSchedulesOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid student identifier" },
    401: { description: "Authentication required" },
    403: { description: "Student outside the caller's permitted scope" },
    404: { description: "Student not found" },
    500: { description: "Service unavailable" },
  };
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
}
