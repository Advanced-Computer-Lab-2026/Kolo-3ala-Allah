import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export function registerSystemOpenApi(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/api/health",
    summary: "Technical health check",
    responses: {
      200: {
        description: "API process is running",
        content: {
          "application/json": {
            schema: z.object({ status: z.literal("ok") }),
          },
        },
      },
    },
  });
}
