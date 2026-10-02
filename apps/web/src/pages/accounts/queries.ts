import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";

export function useRoster(search?: string, enabled = true) {
  return useQuery({
    queryKey: ["roster", search?.trim()],
    enabled,
    queryFn: async () => {
      const trimmed = search?.trim();
      const { data, response } = await apiClient.GET("/api/accounts/students", {
        params: {
          query: trimmed ? { search: trimmed } : {},
        },
      });
      if (!data || !response.ok) throw new Error("Could not fetch the student roster.");
      return data;
    },
  });
}

export function useStudentDetails(id: string | null) {
  return useQuery({
    queryKey: ["student-details", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, response } = await apiClient.GET("/api/accounts/students/{id}", {
        params: {
          path: { id },
        },
      });
      if (!data || !response.ok) throw new Error("Could not fetch student details.");
      return data;
    },
    enabled: Boolean(id),
  });
}
