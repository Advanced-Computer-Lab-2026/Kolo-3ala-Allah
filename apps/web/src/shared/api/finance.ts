import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

export type ExtraHoursRequestView =
  paths["/api/finance/extra-hours/requests"]["get"]["responses"][200]["content"]["application/json"][number];

export type DeferredChargeView =
  paths["/api/finance/deferred-charges"]["get"]["responses"][200]["content"]["application/json"][number];

export type ConfirmInstallmentResponse =
  paths["/api/finance/extra-hours/requests/{id}/confirm-installment"]["post"]["responses"][200]["content"]["application/json"];

export function useWallet() {
  return useQuery({
    queryKey: ["finance", "wallet"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/wallet");
      if (!data || !response.ok) throw new Error("Could not load your wallet.");
      return data;
    },
  });
}

export function useExtraHoursRequests() {
  return useQuery({
    queryKey: ["finance", "extra-hours", "requests"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/extra-hours/requests");
      if (!data || !response.ok) throw new Error("Could not load extra-hours requests.");
      return data;
    },
  });
}

export function useDeferredCharges() {
  return useQuery({
    queryKey: ["finance", "deferred-charges"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/deferred-charges");
      if (!data || !response.ok) throw new Error("Could not load deferred charges.");
      return data;
    },
  });
}

export function useConfirmInstallment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { data, response, error } = await apiClient.POST(
        "/api/finance/extra-hours/requests/{id}/confirm-installment",
        {
          params: { path: { id: requestId } },
        },
      );
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string } | undefined)?.message ??
            "Could not confirm installment deferral.",
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["finance"] });
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      queryClient.invalidateQueries({ queryKey: ["schedule"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
