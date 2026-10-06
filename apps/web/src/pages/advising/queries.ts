import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";

export function useAdvisingStudents(enabled = true) {
  return useQuery({
    queryKey: ["advising-students"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/advising/students");
      if (!data || !response.ok) throw new Error("Could not load advising students.");
      return data;
    },
  });
}
