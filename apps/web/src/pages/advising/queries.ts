import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";

export function useAdvisingStudents(search = "", enabled = true) {
  return useQuery({
    queryKey: ["advising-students", search],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/advising/students", {
        params: { query: search ? { q: search } : {} },
      });
      if (!data || !response.ok) throw new Error("Could not load advising students.");
      return data;
    },
  });
}
