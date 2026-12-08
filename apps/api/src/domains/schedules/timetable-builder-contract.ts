import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  calendarSessionSchema,
  studentParameterSchema,
  weeklyScheduleSchema,
} from "./calendar-contract.js";

export const applyTimetableBuilderSchema = z.strictObject({
  academicTermId: z.string().regex(/^[a-f\d]{24}$/i),
  expectedRevision: z.number().int().positive(),
  assignments: z
    .array(
      z.strictObject({
        courseCode: z.string().min(1).max(30),
        offeringRevision: z.number().int().positive(),
        slotIds: z.array(z.string().min(1)),
      }),
    )
    .min(1),
});

const timetableBuilderPreviewSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    apply: applyTimetableBuilderSchema,
    sessions: z.array(calendarSessionSchema),
    movedSessions: z.array(calendarSessionSchema),
    preferences: z.array(z.object({ label: z.string(), met: z.boolean() })),
    searchLimited: z.boolean(),
  }),
  z.object({
    status: z.enum(["blocked", "search-limited"]),
    issues: z.array(z.string()).min(1),
  }),
]);

export type ApplyTimetableBuilder = z.infer<typeof applyTimetableBuilderSchema>;
export type TimetableBuilderPreview = z.infer<typeof timetableBuilderPreviewSchema>;

export function registerTimetableBuilderOpenApi(registry: OpenAPIRegistry) {
  const error = { "application/json": { schema: z.object({ message: z.string() }) } };
  const path = "/api/schedules/students/{studentId}/draft-timetable-builder";
  for (const method of ["get", "post"] as const) {
    registry.registerPath({
      path,
      method,
      tags: ["Schedules"],
      summary:
        method === "get"
          ? "Preview a complete timetable for the courses in an advising draft"
          : "Apply a reviewed advising timetable to its draft",
      request: {
        params: studentParameterSchema,
        ...(method === "post"
          ? {
              body: {
                required: true,
                content: { "application/json": { schema: applyTimetableBuilderSchema } },
              },
            }
          : {}),
      },
      responses: {
        200: {
          description:
            method === "get" ? "Builder preview or academic blockers" : "Updated advising draft",
          content: {
            "application/json": {
              schema: method === "get" ? timetableBuilderPreviewSchema : weeklyScheduleSchema,
            },
          },
        },
        400: { description: "Invalid student or apply request", content: error },
        401: { description: "Unauthenticated or inactive account" },
        403: { description: "Advisor or Coordinator access required", content: error },
        404: { description: "Advising student, term or draft unavailable", content: error },
        409: {
          description: "Draft, offering or seat state no longer permits the operation",
          content: error,
        },
      },
    });
  }
}
