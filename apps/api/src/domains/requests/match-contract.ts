import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { calendarSessionSchema } from "../schedules/calendar-contract.js";

export const marketplaceMatchStatusSchema = z.enum([
  "AwaitingConfirmation",
  "Executed",
  "Declined",
  "Expired",
  "Invalidated",
]);

export const marketplaceMatchTypeSchema = z.enum(["direct", "circular"]);

export const marketplaceConfirmationStatusSchema = z.enum(["Pending", "Confirmed", "Declined"]);

export const marketplaceDestinationTimetableSchema = z.object({
  groupNumber: z.string(),
  sessions: z.array(calendarSessionSchema),
  daysOff: z.array(z.number().int().min(0).max(6)),
});

export const marketplaceMatchParticipantSchema = z.object({
  anonymousLabel: z.string(),
  currentGroup: z.string(),
  destinationGroup: z.string(),
  confirmationStatus: marketplaceConfirmationStatusSchema,
  confirmedAt: z.iso.datetime().nullable(),
  isViewer: z.boolean(),
  destinationTemplateId: z.string(),
  scheduleRevision: z.number().int().positive(),
  /** Whole-schedule preview of the destination group; null when it cannot be resolved. */
  destinationTimetable: marketplaceDestinationTimetableSchema.nullable().optional(),
});

export const marketplaceMatchSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  academicTermName: z.string().nullable().optional(),
  academicYear: z.string().nullable().optional(),
  season: z.string().nullable().optional(),
  matchType: marketplaceMatchTypeSchema,
  status: marketplaceMatchStatusSchema,
  proposedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  executedAt: z.iso.datetime().nullable(),
  terminalReason: z.string().nullable(),
  confirmedCount: z.number().int().nonnegative(),
  participantCount: z.number().int().positive(),
  viewerConfirmationStatus: marketplaceConfirmationStatusSchema.nullable(),
  participants: z.array(marketplaceMatchParticipantSchema),
  canConfirm: z.boolean(),
  canDecline: z.boolean(),
});

export const marketplaceMatchesSchema = z.array(marketplaceMatchSchema);

export const marketplaceMatchParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid marketplace match identifier."),
});

/** Confirm and decline act on the path identifier only; any body field is rejected. */
export const marketplaceConfirmBodySchema = z.object({}).strict();
export const marketplaceDeclineBodySchema = z.object({}).strict();

export const marketplaceScanResultSchema = z.object({
  createdMatchIds: z.array(z.string()),
});

export const coordinatorMarketplaceParticipantSchema = z.object({
  anonymousLabel: z.string(),
  currentGroup: z.string(),
  destinationGroup: z.string(),
  confirmationStatus: marketplaceConfirmationStatusSchema,
  scheduleId: z.string(),
  scheduleRevision: z.number().int().positive(),
});

export const coordinatorMarketplaceMatchSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  academicTermName: z.string().nullable().optional(),
  academicYear: z.string().nullable().optional(),
  season: z.string().nullable().optional(),
  matchType: marketplaceMatchTypeSchema,
  status: marketplaceMatchStatusSchema,
  proposedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  executedAt: z.iso.datetime().nullable(),
  terminalReason: z.string().nullable(),
  confirmedCount: z.number().int().nonnegative(),
  participantCount: z.number().int().positive(),
  participants: z.array(coordinatorMarketplaceParticipantSchema),
});

export const coordinatorMarketplaceTermSchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.string(),
});

export const coordinatorMarketplaceMatchesSchema = z.object({
  items: z.array(coordinatorMarketplaceMatchSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  availableTerms: z.array(coordinatorMarketplaceTermSchema),
});

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid academic term identifier.");

export const coordinatorMarketplaceQuerySchema = z
  .object({
    status: marketplaceMatchStatusSchema.optional(),
    matchType: marketplaceMatchTypeSchema.optional(),
    academicTermId: objectIdSchema.optional(),
    proposedFrom: z.iso.datetime().optional(),
    proposedTo: z.iso.datetime().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export type MarketplaceMatchContractView = z.infer<typeof marketplaceMatchSchema>;
export type CoordinatorMarketplaceMatchContractView = z.infer<
  typeof coordinatorMarketplaceMatchSchema
>;
export type CoordinatorMarketplaceQuery = z.infer<typeof coordinatorMarketplaceQuerySchema>;
export type CoordinatorMarketplacePageContractView = z.infer<
  typeof coordinatorMarketplaceMatchesSchema
>;

export function registerMarketplaceMatchOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));

  registry.register("MarketplaceMatch", marketplaceMatchSchema);
  registry.register("CoordinatorMarketplaceMatch", coordinatorMarketplaceMatchSchema);

  registry.registerPath({
    method: "get",
    path: "/api/requests/marketplace/matches/mine",
    summary: "List Smart Schedule Swap Marketplace matches for the authenticated Normal Student",
    responses: {
      200: {
        description: "Matches involving the student, newest first",
        content: json(marketplaceMatchesSchema),
      },
      401: { description: "Authentication required" },
      403: { description: "Only Normal Students may view marketplace matches", content: message },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/requests/marketplace/matches/{id}",
    summary: "View an authorized marketplace match",
    request: { params: marketplaceMatchParamsSchema },
    responses: {
      200: {
        description: "Match details for a participant",
        content: json(marketplaceMatchSchema),
      },
      400: { description: "Invalid match identifier", content: message },
      401: { description: "Authentication required" },
      403: { description: "Caller is not allowed to view this match", content: message },
      404: { description: "Match not found for this caller", content: message },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/requests/marketplace/matches/{id}/confirm",
    summary: "Confirm participation in a marketplace match",
    request: {
      params: marketplaceMatchParamsSchema,
      body: { required: false, content: json(marketplaceConfirmBodySchema) },
    },
    responses: {
      200: {
        description: "Updated match; executes atomically when every participant has confirmed",
        content: json(marketplaceMatchSchema),
      },
      400: { description: "Invalid match identifier or unexpected request body", content: message },
      401: { description: "Authentication required" },
      403: { description: "Only Normal Students may confirm", content: message },
      404: { description: "Match not found for this caller", content: message },
      409: {
        description: "Match is no longer confirmable or changed concurrently",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/requests/marketplace/matches/{id}/decline",
    summary: "Decline participation in a marketplace match",
    request: {
      params: marketplaceMatchParamsSchema,
      body: { required: false, content: json(marketplaceDeclineBodySchema) },
    },
    responses: {
      200: {
        description: "Match declined and reservations released",
        content: json(marketplaceMatchSchema),
      },
      400: { description: "Invalid match identifier or unexpected request body", content: message },
      401: { description: "Authentication required" },
      403: { description: "Only Normal Students may decline", content: message },
      404: { description: "Match not found for this caller", content: message },
      409: {
        description: "Match is no longer declinable or changed concurrently",
        content: message,
      },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/requests/marketplace/scan",
    summary: "Refresh automatic marketplace matching for the authenticated Normal Student",
    description:
      "Normal Students only. Scans open swap preferences in the student's current academic term and proposes eligible exchanges. Coordinators have read-only oversight and cannot trigger matching.",
    responses: {
      200: {
        description: "Newly proposed match identifiers",
        content: json(marketplaceScanResultSchema),
      },
      401: { description: "Authentication required" },
      403: {
        description: "Only Normal Students may refresh matching",
        content: message,
      },
      429: { description: "Matching was refreshed too recently", content: message },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/requests/marketplace/oversight",
    summary: "Read-only Coordinator oversight of marketplace matches",
    request: { query: coordinatorMarketplaceQuerySchema },
    responses: {
      200: {
        description: "Paginated marketplace matches without student identities",
        content: json(coordinatorMarketplaceMatchesSchema),
      },
      400: { description: "Invalid or unsupported filters", content: message },
      401: { description: "Authentication required" },
      403: { description: "Only Coordinators may oversee the marketplace", content: message },
      500: { description: "Service unavailable" },
    },
  });
}
