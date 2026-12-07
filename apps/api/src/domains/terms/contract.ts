import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { roomMutationErrorSchema } from "../rooms/conflict-contract.js";

export const seasons = ["winter", "spring", "summer"] as const;
const instant = z.iso.datetime({ offset: true });

export const academicYearSchema = z
  .string()
  .trim()
  .regex(/^\d{4}\/\d{4}$/, "Academic year must look like 2026/2027.")
  .refine(
    (value) => Number(value.slice(5)) === Number(value.slice(0, 4)) + 1,
    "Academic year must span two consecutive years.",
  );

const termFieldsSchema = z.object({
  name: z.string().trim().min(1, "Term name is required.").max(100),
  academicYear: academicYearSchema,
  season: z.enum(seasons),
  startsAt: instant,
  endsAt: instant,
  teachingStartsAt: instant,
  teachingEndsAt: instant,
  advisingDeadline: instant,
  swapDeadline: instant,
});

export const createTermSchema = termFieldsSchema.superRefine((term, context) => {
  const time = (value: string) => new Date(value).getTime();
  const issue = (path: string, message: string) =>
    context.addIssue({ code: "custom", path: [path], message });
  if (time(term.startsAt) >= time(term.endsAt))
    issue("endsAt", "The term must start before it ends.");
  if (time(term.teachingStartsAt) >= time(term.teachingEndsAt))
    issue("teachingEndsAt", "Teaching must start before it ends.");
  if (
    time(term.teachingStartsAt) < time(term.startsAt) ||
    time(term.teachingEndsAt) > time(term.endsAt)
  )
    issue("teachingStartsAt", "Teaching dates must fall within the term.");
});
export type CreateTermInput = z.infer<typeof createTermSchema>;

// Cross-field rules are checked by the service against the merged, final term.
export const updateTermSchema = termFieldsSchema
  .partial()
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    "Provide at least one term field to update.",
  );
export type UpdateTermInput = z.infer<typeof updateTermSchema>;
export const termParameterSchema = z.object({ termId: z.string().regex(/^[a-f\d]{24}$/i) });

export const academicTermSchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.enum(seasons),
  timezone: z.literal("Africa/Cairo"),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  teachingStartsAt: z.iso.datetime(),
  teachingEndsAt: z.iso.datetime(),
  advisingDeadline: z.iso.datetime(),
  swapDeadline: z.iso.datetime(),
});
export type AcademicTermView = z.infer<typeof academicTermSchema>;

export function registerTermsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(roomMutationErrorSchema);
  registry.registerPath({
    method: "post",
    path: "/api/terms",
    summary: "Create an academic term with its registration and advising-season dates",
    request: { body: { required: true, content: json(createTermSchema) } },
    responses: {
      201: { description: "Created academic term", content: json(academicTermSchema) },
      400: { description: "Missing or invalid term data", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      409: {
        description: "A term already exists for this academic year and season",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "get",
    path: "/api/terms",
    summary: "Academic terms an administrator can select for updating, newest first",
    responses: {
      200: { description: "Academic terms", content: json(z.array(academicTermSchema)) },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role required", content: message },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "patch",
    path: "/api/terms/{termId}",
    summary: "Update an academic term and its registration and advising-season dates",
    request: {
      params: termParameterSchema,
      body: { required: true, content: json(updateTermSchema) },
    },
    responses: {
      200: { description: "Updated academic term", content: json(academicTermSchema) },
      400: { description: "Invalid term identifier or term data", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Administrator role or trusted origin required", content: message },
      404: { description: "Academic term not found", content: message },
      409: {
        description: "Duplicate academic year and season, or the term changed concurrently",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });
}
