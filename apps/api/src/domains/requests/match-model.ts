import mongoose, { Schema } from "mongoose";

/**
 * Smart Schedule Swap Marketplace match persistence.
 *
 * Active participation is reserved through SwapMatchReservation documents with a
 * unique index on requestId. Do not rely only on array uniqueness or in-process locks.
 *
 * Authoritative group membership is StudentSchedule.groupNumber (+ standardTemplateId /
 * assignments). StudentProfile.studyGroup is synchronized to the same group during
 * manual and marketplace swaps so roster/details UIs stay consistent.
 */

export const marketplaceMatchStatuses = [
  "AwaitingConfirmation",
  "Executed",
  "Declined",
  "Expired",
  "Invalidated",
] as const;
export type MarketplaceMatchStatus = (typeof marketplaceMatchStatuses)[number];

export const marketplaceMatchTypes = ["direct", "circular"] as const;
export type MarketplaceMatchType = (typeof marketplaceMatchTypes)[number];

export const marketplaceParticipantConfirmationStatuses = [
  "Pending",
  "Confirmed",
  "Declined",
] as const;
export type MarketplaceParticipantConfirmationStatus =
  (typeof marketplaceParticipantConfirmationStatuses)[number];

const matchParticipantSchema = new Schema(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "SwapRequest",
      required: true,
    },
    studentProfileId: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
    },
    studentUserId: { type: String, required: true },
    /** Anonymous label shown to peers (Participant A/B/C). */
    anonymousLabel: { type: String, required: true },
    currentGroup: { type: String, required: true },
    destinationGroup: { type: String, required: true },
    currentTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "StandardScheduleTemplate",
      required: true,
    },
    destinationTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "StandardScheduleTemplate",
      required: true,
    },
    scheduleId: { type: String, required: true },
    scheduleRevision: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
    confirmationStatus: {
      type: String,
      enum: marketplaceParticipantConfirmationStatuses,
      default: "Pending",
      required: true,
    },
    confirmedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
  },
  { _id: false },
);

const swapMarketplaceMatchSchema = new Schema(
  {
    academicTermId: { type: String, required: true, index: true },
    matchType: { type: String, enum: marketplaceMatchTypes, required: true },
    status: {
      type: String,
      enum: marketplaceMatchStatuses,
      default: "AwaitingConfirmation",
      required: true,
    },
    /** Sorted request IDs; stable identity for a preference set. */
    candidateKey: { type: String, required: true },
    /**
     * Preference fingerprint at proposal time. Combined with candidateKey to
     * suppress immediate re-proposal of an unchanged declined/expired cycle.
     */
    preferenceFingerprint: { type: String, required: true },
    participants: {
      type: [matchParticipantSchema],
      required: true,
      validate: (value: unknown[]) => value.length === 2 || value.length === 3,
    },
    proposedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
    executedAt: { type: Date, default: null },
    terminalReason: { type: String, default: null },
    terminalAt: { type: Date, default: null },
  },
  { timestamps: true },
);

swapMarketplaceMatchSchema.index({ academicTermId: 1, status: 1, proposedAt: -1 });
swapMarketplaceMatchSchema.index({ "participants.studentUserId": 1, status: 1, proposedAt: -1 });
swapMarketplaceMatchSchema.index({ "participants.requestId": 1, status: 1 });
swapMarketplaceMatchSchema.index({ candidateKey: 1, preferenceFingerprint: 1, status: 1 });
swapMarketplaceMatchSchema.index({ matchType: 1, status: 1, proposedAt: -1 });

export const SwapMarketplaceMatch = mongoose.model(
  "SwapMarketplaceMatch",
  swapMarketplaceMatchSchema,
);

/**
 * Reservation row preventing one Open request from joining multiple active matches.
 * Inserted in the same transaction as match creation; deleted when the match ends.
 */
const swapMatchReservationSchema = new Schema(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "SwapRequest",
      required: true,
      unique: true,
    },
    matchId: {
      type: Schema.Types.ObjectId,
      ref: "SwapMarketplaceMatch",
      required: true,
      index: true,
    },
    studentUserId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const SwapMatchReservation = mongoose.model(
  "SwapMatchReservation",
  swapMatchReservationSchema,
);

/**
 * Suppresses re-proposing the exact same declined/expired candidate while
 * preferences are unchanged. Legitimate alternative cycles remain allowed.
 */
const swapMatchSuppressionSchema = new Schema(
  {
    candidateKey: { type: String, required: true },
    preferenceFingerprint: { type: String, required: true },
    academicTermId: { type: String, required: true },
    suppressedUntil: { type: Date, required: true },
    reason: { type: String, enum: ["declined", "expired"], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

swapMatchSuppressionSchema.index(
  { candidateKey: 1, preferenceFingerprint: 1, academicTermId: 1 },
  { unique: true },
);
swapMatchSuppressionSchema.index({ suppressedUntil: 1 });

export const SwapMatchSuppression = mongoose.model(
  "SwapMatchSuppression",
  swapMatchSuppressionSchema,
);

/**
 * Coalesced term-scoped rematch jobs. Enqueued after marketplace lifecycle events
 * commit successfully; a worker retries failed attempts.
 */
const swapMarketplaceRematchJobSchema = new Schema(
  {
    academicTermId: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "processing"],
      default: "pending",
      required: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    nextAttemptAt: { type: Date, required: true },
    lastError: { type: String, default: null },
  },
  { timestamps: true },
);
swapMarketplaceRematchJobSchema.index({ academicTermId: 1 }, { unique: true });
swapMarketplaceRematchJobSchema.index({ status: 1, nextAttemptAt: 1 });

export const SwapMarketplaceRematchJob = mongoose.model(
  "SwapMarketplaceRematchJob",
  swapMarketplaceRematchJobSchema,
);

/**
 * Shared, persistent student marketplace scan throttle.
 * Timestamps are pruned on each consume; expired rows are cleaned by workers/tests.
 */
const swapMarketplaceScanThrottleSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    timestamps: { type: [Date], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);
swapMarketplaceScanThrottleSchema.index({ updatedAt: 1 });

export const SwapMarketplaceScanThrottle = mongoose.model(
  "SwapMarketplaceScanThrottle",
  swapMarketplaceScanThrottleSchema,
);

/** Optional completion metadata on SwapRequest for marketplace circular exchanges. */
export const swapRequestMarketplaceCompletionFields = {
  completionSource: {
    type: String,
    enum: ["manual", "marketplace"],
    default: null,
  },
  marketplaceMatchId: {
    type: Schema.Types.ObjectId,
    ref: "SwapMarketplaceMatch",
    default: null,
  },
} as const;
