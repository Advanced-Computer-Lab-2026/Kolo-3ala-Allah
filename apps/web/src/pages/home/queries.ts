import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";

/** Coordinator pending work; shares its cache key with the Pending work page. */
export function usePendingWork(enabled: boolean) {
  return useQuery({
    queryKey: ["pending-work"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/schedules/pending-work");
      if (result.error || !result.data) throw new Error("Could not load pending work.");
      return result.data;
    },
  });
}
