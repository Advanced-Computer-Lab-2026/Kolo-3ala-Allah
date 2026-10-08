import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { rosterSchema, studentDetailsSchema } from "../accounts/contract.js";
import { json, accountErrorResponses as errors } from "../accounts/contract-responses.js";

export const advisingStudentsSchema = rosterSchema;
export const advisingStudentsQuerySchema = z.object({ q: z.string().trim().max(100).optional() });

export function registerAdvisingOpenApi(registry: OpenAPIRegistry) {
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
