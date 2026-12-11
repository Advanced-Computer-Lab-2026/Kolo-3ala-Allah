import { z } from "zod";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

export const clubIdSchema = z.object({ clubId: z.string().regex(/^[a-f\d]{24}$/i) });
export const createClubSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).default(""),
  })
  .strict();
export const assignClubHeadSchema = z
  .object({
    studentId: z
      .string()
      .trim()
      .regex(/^\d{2}-\d{4,5}$/),
  })
  .strict();
export const clubSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  clubHeadUserId: z.string().nullable(),
  clubHeadName: z.string().nullable(),
  clubHeadStudentId: z.string().nullable(),
});
export const myClubSchema = clubSchema.nullable();

export function registerClubsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errors = {
    400: { description: "Invalid input" },
    401: { description: "Authentication required" },
    403: { description: "Administrator or assigned club head access required" },
    404: { description: "Club or student not found" },
    409: { description: "Club already exists or student is already assigned" },
  };
  registry.registerPath({
    method: "get",
    path: "/api/clubs",
    summary: "List student clubs and their heads (Administrator)",
    responses: { 200: { description: "Club list", content: json(z.array(clubSchema)) }, ...errors },
  });
  registry.registerPath({
    method: "get",
    path: "/api/clubs/my",
    summary: "Show the signed-in student's club head assignment",
    responses: {
      200: { description: "Current student's club head assignment", content: json(myClubSchema) },
      ...errors,
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/clubs",
    summary: "Create a student club (Administrator)",
    request: { body: { required: true, content: json(createClubSchema) } },
    responses: { 201: { description: "Club created", content: json(clubSchema) }, ...errors },
  });
  registry.registerPath({
    method: "put",
    path: "/api/clubs/{clubId}/head",
    summary: "Assign a student as club head (Administrator)",
    request: {
      params: clubIdSchema,
      body: { required: true, content: json(assignClubHeadSchema) },
    },
    responses: { 200: { description: "Club head assigned", content: json(clubSchema) }, ...errors },
  });
  registry.registerPath({
    method: "delete",
    path: "/api/clubs/{clubId}/head",
    summary: "Remove a club's head assignment (Administrator)",
    request: { params: clubIdSchema },
    responses: { 200: { description: "Club head removed", content: json(clubSchema) }, ...errors },
  });
}
