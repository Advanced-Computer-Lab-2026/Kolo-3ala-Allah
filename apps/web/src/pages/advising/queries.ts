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

export function useAdvisingStudentDetails(id: string | null) {
  return useQuery({
    queryKey: ["advising-student-details", id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return null;

      const { data, response } = await apiClient.GET(
        "/api/advising/students/{id}",
        {
          params: {
            path: { id },
          },
        },
      );

      if (!data || !response.ok) {
        throw new Error("Could not load advising student details.");
      }

      return data;
    },
  });
}
