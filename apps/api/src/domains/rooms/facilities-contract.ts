import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const roomFacilitiesSchema = z.object({ options: z.array(z.string()) });
export function registerRoomFacilitiesOpenApi(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/api/rooms/facilities",
    summary: "Shared room facility choices, including existing stored values",
    responses: {
      200: {
        description: "Facility options without room details",
        content: { "application/json": { schema: roomFacilitiesSchema } },
      },
      401: { description: "Authenticated active account required" },
      403: { description: "Student, advisor, administrator or coordinator access required" },
      500: { description: "Service unavailable" },
    },
  });
}
