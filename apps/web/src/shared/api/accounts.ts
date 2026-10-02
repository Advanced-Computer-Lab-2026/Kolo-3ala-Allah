import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";

export function useOwnProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/accounts/profile");
      if (!data || !response.ok) throw new Error("Could not load your profile. Please try again.");
      return data;
    },
  });
}
