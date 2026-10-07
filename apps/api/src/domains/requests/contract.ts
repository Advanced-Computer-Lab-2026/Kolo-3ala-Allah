import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { calendarSessionSchema } from "../schedules/calendar-contract.js";

export const destinationGroupScheduleSchema = z.object({
  templateId: z.string(),
  groupNumber: z.string(),
  major: z.string(),
  semester: z.number().int().positive(),
  academicTermId: z.string(),
  courseCodes: z.array(z.string()),
  sessions: z.array(calendarSessionSchema),
  daysOff: z.array(z.number().int().min(0).max(6)),
});
export type DestinationGroupSchedule = z.infer<typeof destinationGroupScheduleSchema>;

export const swapDestinationsStudentSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  studentId: z.string().nullable(),
  studentType: z.literal("normal-student"),
  currentGroupNumber: z.string().nullable(),
  registeredCourseCodes: z.array(z.string()),
});

export const swapDestinationsTermSchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.string(),
  timezone: z.literal("Africa/Cairo"),
  swapDeadline: z.iso.datetime(),
});

export const swapDestinationsViewSchema = z.object({
  student: swapDestinationsStudentSchema,
  term: swapDestinationsTermSchema.nullable(),
  destinationGroups: z.array(destinationGroupScheduleSchema),
});
export type SwapDestinationsView = z.infer<typeof swapDestinationsViewSchema>;

export const swapDestinationsQuerySchema = z.object({
  studentId: z.string().optional(),
});

export function registerRequestsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
  const errors = {
    400: { description: "Invalid request parameters", content: message },
    401: { description: "Authentication required" },
    403: {
      description: "Whole-schedule swap is only available for normal students",
      content: message,
    },
    404: { description: "Student or term record not found", content: message },
    500: { description: "Service unavailable" },
  };

  registry.registerPath({
    method: "get",
    path: "/api/requests/swap-destinations",
    summary:
      "View eligible destination group numbers and complete weekly schedules for a whole-schedule swap",
    request: {
      query: swapDestinationsQuerySchema,
    },
    responses: {
      200: {
        description: "Eligible destination group numbers and their complete schedules",
        content: json(swapDestinationsViewSchema),
      },
      ...errors,
    },
  });
}
