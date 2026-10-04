import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { buildRosterQueryParams, type RosterFilterParams } from "./roster-filter";

export { type RosterFilterParams, buildRosterQueryParams } from "./roster-filter";

export function useRoster(filters?: string | RosterFilterParams, enabled = true) {
  const queryParams = buildRosterQueryParams(filters);

  return useQuery({
    queryKey: ["roster", queryParams],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/accounts/students", {
        params: {
          query: queryParams,
        },
      });
      if (!data || !response.ok) throw new Error("Could not load students.");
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

export function useSetAccountStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { data, response } = await apiClient.PATCH("/api/accounts/users/{id}/status", {
        params: { path: { id } },
        body: { active },
      });
      if (!data || !response.ok) throw new Error("Could not update account status.");
      return data;
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["roster"] }),
        queryClient.invalidateQueries({ queryKey: ["student-details", variables.id] }),
      ]);
    },
  });
}
