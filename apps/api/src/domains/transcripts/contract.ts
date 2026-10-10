import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const yearQuerySchema = z.object({
  academicYear: z.string().regex(/^\d{4}\/\d{4}$/),
});
export const transcriptStudentParameterSchema = z.object({
  studentId: z.string().regex(/^[a-f\d]{24}$/i),
});
export const attendedYearsSchema = z.array(z.string());
export const transcriptSchema = z.object({
  academicYear: z.string(),
  student: z.object({ id: z.string(), fullName: z.string(), studentId: z.string().nullable() }),
  courses: z.array(
    z.object({
      id: z.string(),
      term: z.object({
        id: z.string(),
        name: z.string(),
        season: z.enum(["winter", "spring", "summer"]),
      }),
      courseCode: z.string(),
      courseName: z.string(),
      creditHours: z.number().nullable(),
      result: z.string().nullable(),
      makeups: z.array(
        z.object({
          attempt: z.enum(["first", "second"]),
          examinationDate: z.iso.datetime(),
          result: z.string(),
        }),
      ),
    }),
  ),
});
export type Transcript = z.infer<typeof transcriptSchema>;

export function registerTranscriptsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid student identifier or academic year" },
    401: { description: "Authentication required" },
    403: { description: "Transcript outside the caller's permitted scope" },
    404: { description: "Student or attended academic year not found" },
    500: { description: "Service unavailable" },
  };
  for (const [path, selected] of [
    ["/api/transcripts/me", false],
    ["/api/transcripts/students/{studentId}", true],
  ] as const) {
    const request = selected ? { params: transcriptStudentParameterSchema } : {};
    registry.registerPath({
      method: "get",
      path: `${path}/academic-years`,
      summary: "List recorded attended academic years for an authorized student",
      request,
      responses: {
        200: { description: "Attended academic years", content: json(attendedYearsSchema) },
        ...errors,
      },
    });
    registry.registerPath({
      method: "get",
      path,
      summary: "View recorded course and makeup results for one attended academic year",
      request: { ...request, query: yearQuerySchema },
      responses: {
        200: { description: "Transcript for one academic year", content: json(transcriptSchema) },
        ...errors,
      },
    });
    registry.registerPath({
      method: "get",
      path: `${path}/pdf`,
      summary:
        "Download recorded course and makeup results for one attended academic year as a PDF",
      request: { ...request, query: yearQuerySchema },
      responses: {
        200: {
          description: "Official transcript PDF for one academic year",
          content: { "application/pdf": { schema: z.string() } },
        },
        ...errors,
      },
    });
  }
}
