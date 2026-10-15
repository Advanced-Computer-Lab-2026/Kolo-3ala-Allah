import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

export type SwapDestinationsView =
  paths["/api/requests/swap-destinations"]["get"]["responses"][200]["content"]["application/json"];
export type DestinationGroupSchedule = SwapDestinationsView["destinationGroups"][number];
export type CreateSwapRequestInput = NonNullable<
  paths["/api/requests/swap-requests"]["post"]["requestBody"]
>["content"]["application/json"];
export type SwapRequestView =
  paths["/api/requests/swap-requests"]["post"]["responses"][201]["content"]["application/json"];
export type MySwapRequestView =
  paths["/api/requests/swap-requests/mine"]["get"]["responses"][200]["content"]["application/json"][number];

export function useMySwapRequests(enabled: boolean = true) {
  return useQuery({
    queryKey: ["my-swap-requests"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/swap-requests/mine");
      if (!result.data || !result.response.ok) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not load your swap requests. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
  });
}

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

export function useSubmitSwapRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateSwapRequestInput) => {
      const result = await apiClient.POST("/api/requests/swap-requests", { body: input });
      if (!result.response.ok || !result.data) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not submit your swap request. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["swap-destinations"] });
      await queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] });
    },
  });
}
