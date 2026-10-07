import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

export type SwapDestinationsView =
  paths["/api/requests/swap-destinations"]["get"]["responses"][200]["content"]["application/json"];
export type DestinationGroupSchedule = SwapDestinationsView["destinationGroups"][number];

export function useSwapDestinations(studentId?: string | null, enabled: boolean = true) {
  return useQuery({
    queryKey: ["swap-destinations", studentId ?? "me"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/swap-destinations", {
        params: { query: studentId ? { studentId } : {} },
      });
      if (!result.data || !result.response.ok) {
        throw new Error(
          result.response.status === 403
            ? "Whole-schedule swap is only available for normal students."
            : result.response.status === 404
              ? "Student or academic term not found."
              : "Could not load eligible destination groups. Please try again.",
        );
      }
      return result.data;
    },
  });
}
