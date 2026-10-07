import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { rosterSchema } from "../accounts/contract.js";
import { json, accountErrorResponses as errors } from "../accounts/contract-responses.js";

export const advisingStudentsSchema = rosterSchema;

export function registerAdvisingOpenApi(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/api/advising/students",
    tags: ["Advising"],
    summary: "List all advising students for Advisors",
    responses: {
      200: {
        description: "All advising students with advisors and workflow status",
        content: json(advisingStudentsSchema),
      },
      ...errors,
    },
  });
}
