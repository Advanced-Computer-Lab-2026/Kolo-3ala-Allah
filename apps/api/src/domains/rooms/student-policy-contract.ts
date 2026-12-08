import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { bookingPolicyFieldsSchema } from "./contract.js";

export const studentRoomPolicySchema = bookingPolicyFieldsSchema;
export function registerStudentRoomPolicyOpenApi(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/api/rooms/booking-policy",
    summary: "Student booking limits without staff audit metadata",
    responses: {
      200: {
        description: "Current public booking policy",
        content: { "application/json": { schema: studentRoomPolicySchema } },
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Normal or advising student role required" },
      500: { description: "Service unavailable" },
    },
  });
}
