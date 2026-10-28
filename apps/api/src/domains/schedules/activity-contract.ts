import { z } from "zod";
import { rosterStudentSchema } from "../accounts/contract.js";

export const historyQuerySchema = z
  .object({
    studentUserId: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    action: z.enum(["processed", "reopened"]).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    search: z.string().trim().max(100).optional(),
  })
  .refine(
    (query) => !query.from || !query.to || query.from <= query.to,
    "Start date must precede end date.",
  );
export const historyEntrySchema = z.object({
  studentUserId: z.string(),
  studentId: z.string().nullable(),
  studentName: z.string(),
  action: z.enum(["processed", "reopened"]),
  revision: z.number().nullable(),
  staffName: z.string().nullable(),
  staffEmail: z.string().nullable(),
  staffRole: z.string().nullable(),
  occurredAt: z.iso.datetime(),
  reason: z.string().nullable(),
});
export const pendingWorkSchema = z.array(
  rosterStudentSchema.extend({
    workCategory: z.string().nullable(),
    requests: z.array(
      z.object({
        type: z.string(),
        status: z.string(),
        detail: z.string(),
        updatedAt: z.iso.datetime(),
      }),
    ),
  }),
);
export function registerActivityOpenApi(
  registry: import("@asteasolutions/zod-to-openapi").OpenAPIRegistry,
) {
  const errors = {
    400: { description: "Invalid filters" },
    401: { description: "Authentication required" },
    403: { description: "Forbidden" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/schedules/pending-work",
    summary: "Coordinator pending work",
    responses: {
      200: {
        description: "Student workflow and requests",
        content: { "application/json": { schema: pendingWorkSchema } },
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/history",
    summary: "Schedule processing and reopening history",
    request: { query: historyQuerySchema },
    responses: {
      200: {
        description: "Matching history",
        content: { "application/json": { schema: z.array(historyEntrySchema) } },
      },
      ...errors,
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/schedules/history/export",
    summary: "Export matching schedule activity as CSV",
    request: { query: historyQuerySchema },
    responses: {
      200: { description: "CSV history", content: { "text/csv": { schema: z.string() } } },
      ...errors,
    },
  });
}
