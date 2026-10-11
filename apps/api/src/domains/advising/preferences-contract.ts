import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { json } from "../accounts/contract-responses.js";

const day = z.number().int().min(0).max(6);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const direction = z.enum(["preferred", "avoided"]);
export const schedulingPreferenceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("day"), direction, day }),
  z.strictObject({
    kind: z.literal("time"),
    direction,
    day: day.nullable(),
    startTime: time,
    endTime: time,
  }),
  z.strictObject({
    kind: z.literal("group"),
    offeringId: z.string().regex(/^[a-f\d]{24}$/i),
    component: z.enum(["lecture", "tutorial", "lab"]),
    groupNumber: z.string().trim().min(1).max(80),
  }),
  z.strictObject({ kind: z.literal("day-off"), day }),
]);
export const schedulingPreferencesInputSchema = z
  .strictObject({
    academicTermId: z.string().regex(/^[a-f\d]{24}$/i),
    revision: z.number().int().nonnegative(),
    // Array order is the student's priority ranking, highest priority first.
    preferences: z.array(schedulingPreferenceSchema).max(30),
    note: z.string().trim().max(1000),
  })
  .superRefine((input, context) => {
    const seen = new Set<string>();
    input.preferences.forEach((preference, index) => {
      if (preference.kind === "time" && preference.endTime <= preference.startTime)
        context.addIssue({
          code: "custom",
          path: ["preferences", index, "endTime"],
          message: "End time must follow start time.",
        });
      const key = JSON.stringify(preference);
      if (seen.has(key))
        context.addIssue({
          code: "custom",
          path: ["preferences", index],
          message: "Remove duplicate preferences.",
        });
      seen.add(key);
    });
  });
export const preferenceGroupSchema = z.object({
  offeringId: z.string(),
  courseCode: z.string(),
  component: z.enum(["lecture", "tutorial", "lab"]),
  groupNumber: z.string(),
});
export const schedulingPreferencesViewSchema = z.object({
  academicTerm: z.object({
    id: z.string(),
    name: z.string(),
    advisingDeadline: z.iso.datetime(),
    timezone: z.literal("Africa/Cairo"),
  }),
  revision: z.number().int().nonnegative(),
  preferences: z.array(schedulingPreferenceSchema),
  note: z.string(),
  updatedAt: z.iso.datetime().nullable(),
  canEdit: z.boolean(),
  groups: z.array(preferenceGroupSchema),
});
export type SchedulingPreferencesInput = z.infer<typeof schedulingPreferencesInputSchema>;
export type SchedulingPreferencesView = z.infer<typeof schedulingPreferencesViewSchema>;

export function registerSchedulingPreferencesOpenApi(registry: OpenAPIRegistry) {
  for (const method of ["get", "put"] as const) {
    registry.registerPath({
      method,
      path: "/api/advising/preferences",
      tags: ["Advising"],
      summary:
        method === "get"
          ? "Read my current-term scheduling preferences"
          : "Submit or update my ranked scheduling preferences before the advising deadline",
      ...(method === "put"
        ? { request: { body: { required: true, content: json(schedulingPreferencesInputSchema) } } }
        : {}),
      responses: {
        200: {
          description: "Advisory preferences; academic scheduling rules always take precedence",
          content: json(schedulingPreferencesViewSchema),
        },
        400: {
          description: "Invalid scheduling preference data or unavailable group",
          content: json(z.object({ message: z.string() })),
        },
        401: { description: "Authentication required or account inactive" },
        403: {
          description: "Advising student role, trusted origin and open advising deadline required",
          content: json(z.object({ message: z.string() })),
        },
        404: {
          description: "Current advising term unavailable",
          content: json(z.object({ message: z.string() })),
        },
        409: {
          description: "Preferences or current academic term changed; reload before saving",
          content: json(z.object({ message: z.string() })),
        },
      },
    });
  }

  registry.registerPath({
    method: "get",
    path: "/api/advising/students/{studentId}/preferences",
    tags: ["Advising"],
    summary: "View an advising student's submitted scheduling preferences (Advisor or Coordinator)",
    request: {
      params: z.object({
        studentId: z.string().regex(/^[a-f\d]{24}$/i),
      }),
    },
    responses: {
      200: {
        description: "Advising student's submitted scheduling preferences and priority ranking",
        content: json(schedulingPreferencesViewSchema),
      },
      400: {
        description: "Invalid student identifier",
        content: json(z.object({ message: z.string() })),
      },
      401: { description: "Authentication required or account inactive" },
      403: {
        description: "Advisor or coordinator role required",
        content: json(z.object({ message: z.string() })),
      },
      404: {
        description: "Advising student not found or academic term unavailable",
        content: json(z.object({ message: z.string() })),
      },
    },
  });
}
