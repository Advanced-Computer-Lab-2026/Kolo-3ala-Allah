import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";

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

export function useApprovedExtraHours() {
  return useQuery({
    queryKey: ["finance", "extra-hours", "approved"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/extra-hours/approved");
      if (!data || !response.ok) throw new Error("Could not load approved extra-hours requests.");
      return data;
    },
  });
}

export function useConfirmDeferredExtraHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, response } = await apiClient.POST("/api/finance/extra-hours/{id}/defer", {
        params: { path: { id } },
      });
      if (!data || !response.ok)
        throw new Error("Could not add this amount to your next installment.");
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
    },
  });
}
