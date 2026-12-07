import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";

/*
 * These mirror the API contract in apps/api/src/domains/requests/match-contract.ts.
 * They are written out (rather than indexed from the generated schema) so the web app
 * compiles both before and after `pnpm api:generate` picks up the paginated oversight
 * response and destination timetables. Responses are cast at the boundary below.
 */
export type MarketplaceMatchStatus =
  | "AwaitingConfirmation"
  | "Executed"
  | "Declined"
  | "Expired"
  | "Invalidated";
export type MarketplaceMatchType = "direct" | "circular";
export type MarketplaceConfirmationStatus = "Pending" | "Confirmed" | "Declined";

export type MarketplaceTimetableSession = {
  id: string;
  courseCode: string;
  courseName: string;
  component: string;
  groupNumber: string;
  sessionNumber: number;
  /** 0 = Sunday … 6 = Saturday. */
  day: number;
  startTime: string;
  endTime: string;
  room: string;
  instructor: string | null;
};

export type MarketplaceDestinationTimetable = {
  groupNumber: string;
  sessions: MarketplaceTimetableSession[];
  daysOff: number[];
};

export type MarketplaceParticipantView = {
  anonymousLabel: string;
  currentGroup: string;
  destinationGroup: string;
  confirmationStatus: MarketplaceConfirmationStatus;
  confirmedAt: string | null;
  isViewer: boolean;
  destinationTemplateId: string;
  scheduleRevision: number;
  /** Absent or null when the destination timetable could not be resolved. */
  destinationTimetable?: MarketplaceDestinationTimetable | null;
};

type MatchTermFields = {
  academicTermId: string;
  academicTermName?: string | null;
  academicYear?: string | null;
  season?: string | null;
};

export type MarketplaceMatchView = MatchTermFields & {
  id: string;
  matchType: MarketplaceMatchType;
  status: MarketplaceMatchStatus;
  proposedAt: string;
  expiresAt: string;
  executedAt: string | null;
  terminalReason: string | null;
  confirmedCount: number;
  participantCount: number;
  viewerConfirmationStatus: MarketplaceConfirmationStatus | null;
  participants: MarketplaceParticipantView[];
  canConfirm: boolean;
  canDecline: boolean;
};

export type CoordinatorMarketplaceMatchView = MatchTermFields & {
  id: string;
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
    confirmationStatus: MarketplaceConfirmationStatus;
    scheduleId: string;
    scheduleRevision: number;
  }[];
};

export type CoordinatorMarketplaceTerm = {
  id: string;
  name: string;
  academicYear: string;
  season: string;
};

export type CoordinatorMarketplacePage = {
  items: CoordinatorMarketplaceMatchView[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  availableTerms: CoordinatorMarketplaceTerm[];
};

export type CoordinatorMarketplaceFilters = {
  status?: MarketplaceMatchStatus;
  matchType?: MarketplaceMatchType;
  academicTermId?: string;
  proposedFrom?: string;
  proposedTo?: string;
  page?: number;
  pageSize?: number;
};

/** How often a student's open matches are re-read while someone may still confirm. */
const AWAITING_POLL_MS = 4_000;
/** Root key for every marketplace query, so one invalidation refreshes them all. */
export const marketplaceMatchesKey = ["marketplace-matches"] as const;

function failure(error: unknown, fallback: string) {
  return new Error(
    error && typeof error === "object" && "message" in error ? String(error.message) : fallback,
  );
}

/** Poll only while a match is waiting on someone, and never from a background tab. */
export function marketplacePollInterval(matches: readonly MarketplaceMatchView[] | undefined) {
  if (typeof document !== "undefined" && document.hidden) return false;
  return matches?.some((match) => match.status === "AwaitingConfirmation")
    ? AWAITING_POLL_MS
    : false;
}

export function useMyMarketplaceMatches(enabled: boolean = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...marketplaceMatchesKey, "mine"],
    enabled,
    refetchInterval: (current) => marketplacePollInterval(current.state.data),
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/marketplace/matches/mine");
      if (!result.data || !result.response.ok)
        throw failure(result.error, "Could not load your marketplace matches. Please try again.");
      return result.data as unknown as MarketplaceMatchView[];
    },
  });

  // Another student's confirmation can complete an exchange while this page is open.
  // When a poll shows a match we were waiting on has executed, refresh what it changed.
  const previousStatuses = useRef<Map<string, MarketplaceMatchStatus> | null>(null);
  const matches = query.data;
  useEffect(() => {
    if (!matches) return;
    const previous = previousStatuses.current;
    previousStatuses.current = new Map(matches.map((match) => [match.id, match.status]));
    if (!previous) return;
    const executedWhileWatching = matches.some(
      (match) => match.status === "Executed" && previous.get(match.id) === "AwaitingConfirmation",
    );
    if (executedWhileWatching) void invalidateExecutedSideEffects(queryClient);
  }, [matches, queryClient]);

  return query;
}

export function useCoordinatorMarketplaceMatches(
  filters: CoordinatorMarketplaceFilters,
  enabled: boolean = true,
) {
  return useQuery({
    queryKey: [...marketplaceMatchesKey, "oversight", filters],
    enabled,
    // Keep the previous page on screen while the next one loads.
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/marketplace/oversight", {
        params: { query: filters as never },
      });
      if (!result.data || !result.response.ok)
        throw failure(result.error, "Could not load marketplace matches. Please try again.");
      return result.data as unknown as CoordinatorMarketplacePage;
    },
  });
}

/** What an executed exchange changes outside the marketplace list itself. */
async function invalidateExecutedSideEffects(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] }),
    queryClient.invalidateQueries({ queryKey: ["eligible-swap-requests"] }),
    queryClient.invalidateQueries({ queryKey: ["swap-destinations"] }),
    queryClient.invalidateQueries({ queryKey: ["weekly-schedule", "me"] }),
    queryClient.invalidateQueries({ queryKey: ["pending-work"] }),
    queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    queryClient.invalidateQueries({ queryKey: ["notification-unread-count"] }),
  ]);
}

/** Everything an executed exchange changes: the student's schedule and swap workflows. */
async function invalidateExecutedExchange(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey }),
    invalidateExecutedSideEffects(queryClient),
  ]);
}

function replaceMatch(queryClient: ReturnType<typeof useQueryClient>, match: MarketplaceMatchView) {
  queryClient.setQueryData<MarketplaceMatchView[]>([...marketplaceMatchesKey, "mine"], (matches) =>
    matches?.map((existing) => (existing.id === match.id ? match : existing)),
  );
}

export function useConfirmMarketplaceMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (matchId: string) => {
      const result = await apiClient.POST("/api/requests/marketplace/matches/{id}/confirm", {
        params: { path: { id: matchId } },
      });
      if (!result.data || !result.response.ok)
        throw failure(
          result.error,
          result.response.status === 409
            ? "This match changed or is no longer open. Refresh to see its latest status."
            : "Could not confirm this exchange. Please try again.",
        );
      return result.data as unknown as MarketplaceMatchView;
    },
    onSuccess: async (match) => {
      replaceMatch(queryClient, match);
      if (match.status === "Executed") await invalidateExecutedExchange(queryClient);
      else
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey }),
          queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey });
    },
  });
}

export function useDeclineMarketplaceMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (matchId: string) => {
      const result = await apiClient.POST("/api/requests/marketplace/matches/{id}/decline", {
        params: { path: { id: matchId } },
      });
      if (!result.data || !result.response.ok)
        throw failure(
          result.error,
          result.response.status === 409
            ? "This match changed or is no longer open. Refresh to see its latest status."
            : "Could not decline this exchange. Please try again.",
        );
      return result.data as unknown as MarketplaceMatchView;
    },
    onSuccess: async (match) => {
      replaceMatch(queryClient, match);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey }),
        queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey });
    },
  });
}

/** Normal Students only: scans open preferences in the student's own academic term. */
export function useScanMarketplace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await apiClient.POST("/api/requests/marketplace/scan");
      if (!result.data || !result.response.ok)
        throw failure(
          result.error,
          result.response.status === 429
            ? "You checked a moment ago. Wait a few seconds and try again."
            : "Could not check for new matches. Please try again.",
        );
      return result.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: marketplaceMatchesKey }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({
          queryKey: ["notification-unread-count"],
        }),
      ]);
    },
  });
}
