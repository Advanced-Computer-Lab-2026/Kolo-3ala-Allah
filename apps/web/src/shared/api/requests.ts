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
export type EligibleSwapRequestView =
  paths["/api/requests/swap-requests/eligible"]["get"]["responses"][200]["content"]["application/json"][number];
export type WithdrawSwapRequestView =
  paths["/api/requests/swap-requests/{id}/withdraw"]["patch"]["responses"][200]["content"]["application/json"];
export type CreateSlotChangeRequestInput = NonNullable<
  paths["/api/requests/slot-change-requests"]["post"]["requestBody"]
>["content"]["application/json"];
export type SlotChangeRequestView =
  paths["/api/requests/slot-change-requests"]["post"]["responses"][201]["content"]["application/json"];
export type MySlotChangeRequestView =
  paths["/api/requests/slot-change-requests/mine"]["get"]["responses"][200]["content"]["application/json"][number];

export function useMySlotChangeRequests(enabled: boolean = true, refreshKey = 0) {
  return useQuery({
    queryKey: ["my-slot-change-requests", refreshKey],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/slot-change-requests/mine");
      if (!result.data || !result.response.ok) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not load your slot-change requests. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
  });
}

export async function createSlotChangeRequest(input: CreateSlotChangeRequestInput) {
  const result = await apiClient.POST("/api/requests/slot-change-requests", {
    body: input,
  });
  if (!result.data || !result.response.ok) {
    const responseError = result.error;
    const message =
      responseError && typeof responseError === "object" && "message" in responseError
        ? String(responseError.message)
        : "Could not submit your slot-change request. Please try again.";
    throw new Error(message);
  }
  return result.data;
}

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

export function useEligibleSwapRequests(enabled: boolean = true) {
  return useQuery({
    queryKey: ["eligible-swap-requests"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/swap-requests/eligible");
      if (!result.data || !result.response.ok) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not load available swap requests. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
  });
}

export function useWithdrawSwapRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const result = await apiClient.PATCH("/api/requests/swap-requests/{id}/withdraw", {
        params: { path: { id: requestId } },
      });
      if (!result.response.ok || !result.data) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not withdraw this swap request. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
    onSuccess: async (withdrawal) => {
      queryClient.setQueryData<MySwapRequestView[]>(["my-swap-requests"], (requests) =>
        requests?.map((request) =>
          request.id === withdrawal.id ? { ...request, status: withdrawal.status } : request,
        ),
      );
      await queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["marketplace-matches"] });
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["marketplace-matches"] });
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
      await queryClient.invalidateQueries({ queryKey: ["eligible-swap-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["marketplace-matches"] });
    },
  });
}
