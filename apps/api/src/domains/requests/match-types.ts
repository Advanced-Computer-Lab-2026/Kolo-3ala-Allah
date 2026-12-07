import type { Types } from "mongoose";
import type { MarketplaceMatchStatus, MarketplaceMatchType } from "./match-model.js";
import type { CalendarSession } from "../schedules/calendar-contract.js";

export const DEFAULT_MATCH_LIFETIME_MS = 24 * 60 * 60 * 1000;
export const SUPPRESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const ACTIVE_MATCH_STATUS = "AwaitingConfirmation" as const;
export const ANONYMOUS_LABELS = ["Participant A", "Participant B", "Participant C"] as const;

export type MarketplaceDestinationTimetable = {
  groupNumber: string;
  sessions: CalendarSession[];
  daysOff: number[];
};

export type MarketplaceMatchParticipantView = {
  anonymousLabel: string;
  currentGroup: string;
  destinationGroup: string;
  confirmationStatus: "Pending" | "Confirmed" | "Declined";
  confirmedAt: string | null;
  isViewer: boolean;
  destinationTemplateId: string;
  scheduleRevision: number;
  destinationTimetable: MarketplaceDestinationTimetable | null;
};

export type MarketplaceMatchView = {
  id: string;
  academicTermId: string;
  academicTermName: string | null;
  academicYear: string | null;
  season: string | null;
  matchType: MarketplaceMatchType;
  status: MarketplaceMatchStatus;
  proposedAt: string;
  expiresAt: string;
  executedAt: string | null;
  terminalReason: string | null;
  confirmedCount: number;
  participantCount: number;
  viewerConfirmationStatus: "Pending" | "Confirmed" | "Declined" | null;
  participants: MarketplaceMatchParticipantView[];
  canConfirm: boolean;
  canDecline: boolean;
};

export type CoordinatorMarketplaceMatchView = {
  id: string;
  academicTermId: string;
  academicTermName: string | null;
  academicYear: string | null;
  season: string | null;
  matchType: MarketplaceMatchType;
  status: MarketplaceMatchStatus;
  proposedAt: string;
  expiresAt: string;
  executedAt: string | null;
  terminalReason: string | null;
  confirmedCount: number;
  participantCount: number;
  participants: {
    anonymousLabel: string;
    currentGroup: string;
    destinationGroup: string;
    confirmationStatus: "Pending" | "Confirmed" | "Declined";
    scheduleId: string;
    scheduleRevision: number;
  }[];
};

export type CoordinatorMarketplaceFilters = {
  status?: MarketplaceMatchStatus | undefined;
  matchType?: MarketplaceMatchType | undefined;
  academicTermId?: string | undefined;
  proposedFrom?: string | undefined;
  proposedTo?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
};

export type CoordinatorMarketplacePage = {
  items: CoordinatorMarketplaceMatchView[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  availableTerms: {
    id: string;
    name: string;
    academicYear: string;
    season: string;
  }[];
};

export type LeanMatch = {
  _id: Types.ObjectId;
  academicTermId: string;
  matchType: MarketplaceMatchType;
  status: MarketplaceMatchStatus;
  candidateKey: string;
  preferenceFingerprint: string;
  participants: {
    requestId: Types.ObjectId;
    studentProfileId: Types.ObjectId;
    studentUserId: string;
    anonymousLabel: string;
    currentGroup: string;
    destinationGroup: string;
    currentTemplateId: Types.ObjectId;
    destinationTemplateId: Types.ObjectId;
    scheduleId: string;
    scheduleRevision: number;
    confirmationStatus: "Pending" | "Confirmed" | "Declined";
    confirmedAt: Date | null;
    declinedAt: Date | null;
  }[];
  proposedAt: Date;
  expiresAt: Date;
  executedAt: Date | null;
  terminalReason: string | null;
  terminalAt: Date | null;
};

export type EligibleOpenRequest = {
  _id: Types.ObjectId;
  requester: Types.ObjectId;
  academicTermId: string;
  currentGroup: string;
  currentGroupTemplateId: Types.ObjectId | null;
  desiredGroups: string[];
  desiredGroupTemplateIds: Types.ObjectId[];
  currentSchedule: { scheduleId: string; revision: number };
  createdAt: Date;
  status: string;
};

export function isDuplicateKey(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: number }).code === 11000,
  );
}

export function preferenceFingerprintFor(
  participants: readonly {
    requestId: string;
    currentGroup: string;
    desiredGroups: readonly string[];
  }[],
) {
  return participants
    .map(
      (participant) =>
        `${participant.requestId}:${participant.currentGroup}>${[...participant.desiredGroups].sort().join(",")}`,
    )
    .sort()
    .join(";");
}

export function computeExpiresAt(
  now: Date,
  swapDeadline: Date,
  lifetimeMs = DEFAULT_MATCH_LIFETIME_MS,
) {
  const proposedExpiry = new Date(now.getTime() + lifetimeMs);
  return proposedExpiry.getTime() <= swapDeadline.getTime()
    ? proposedExpiry
    : new Date(swapDeadline);
}

export function isTransientTransactionError(error: unknown) {
  const mongoError = error as {
    code?: number;
    hasErrorLabel?: (label: string) => boolean;
  };
  return Boolean(
    mongoError.code === 112 ||
    mongoError.code === 251 ||
    mongoError.hasErrorLabel?.("TransientTransactionError"),
  );
}
