import { eventQueryKey } from "../../shared/api/events";
import { useAccount } from "../accounts/session";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listHallRequests,
  decideHallRequest,
  withdrawHallRequest,
  type HallFilters,
  type HallDecision,
} from "../../shared/api/halls";
export function useHallRequests(filters: HallFilters, enabled: boolean) {
  const account = useAccount();
  return useQuery({
    queryKey: ["rooms", "hall-requests", account.data?.id, account.data?.role, filters],
    queryFn: ({ signal }) => listHallRequests(filters, signal),
    enabled,
    refetchInterval: 30000,
    retry: false,
  });
}
export function useHallAction() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (
      input:
        | { id: string; revision: number; decision: "withdraw" }
        | { id: string; body: HallDecision },
    ) =>
      "body" in input
        ? decideHallRequest(input.id, input.body)
        : withdrawHallRequest(input.id, input.revision),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["rooms"] }),
        cache.invalidateQueries({ queryKey: eventQueryKey }),
        cache.invalidateQueries({ queryKey: ["notifications"] }),
        cache.invalidateQueries({ queryKey: ["notification-unread-count"] }),
      ]);
    },
  });
}
