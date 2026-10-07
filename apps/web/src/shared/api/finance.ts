import { useQuery } from "@tanstack/react-query";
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
