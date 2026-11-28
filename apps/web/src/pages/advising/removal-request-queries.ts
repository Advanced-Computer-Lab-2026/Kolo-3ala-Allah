import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type MandatoryRemovalStatus = "pending" | "approved" | "rejected";

export type MandatoryRemovalRequest =
  paths["/api/advising/mandatory-course-removal-requests"]["get"]["responses"][200]["content"]["application/json"][number];
export type MandatoryRemovalRequestDetail =
  paths["/api/advising/mandatory-course-removal-requests/{requestId}"]["get"]["responses"][200]["content"]["application/json"];
export type MandatoryRemovalFilters = NonNullable<
  paths["/api/advising/mandatory-course-removal-requests"]["get"]["parameters"]["query"]
>;
export type MandatoryRemovalDecisionInput = {
  decision: "approved" | "rejected";
  responseNote: string;
};

export type MandatoryRemovalAdvisorOption =
  paths["/api/accounts/advisors/options"]["get"]["responses"][200]["content"]["application/json"][number];

function messageFrom(error: unknown, fallback: string) {
  return error && typeof error === "object" && "message" in error
    ? String(error.message)
    : fallback;
}

export function useMandatoryRemovalRequests(enabled: boolean, filters: MandatoryRemovalFilters) {
  return useQuery({
    queryKey: ["mandatory-course-removal-requests", filters],
    enabled,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/advising/mandatory-course-removal-requests",
        { params: { query: filters } },
      );
      if (!data || !response.ok) {
        throw new Error(messageFrom(error, "Could not load mandatory-course removal requests."));
      }
      return data;
    },
  });
}

export function useMandatoryRemovalRequestDetails(requestId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["mandatory-course-removal-request", requestId],
    enabled: enabled && requestId !== null,
    queryFn: async () => {
      if (!requestId) throw new Error("Select a removal request to view its details.");
      const { data, error, response } = await apiClient.GET(
        "/api/advising/mandatory-course-removal-requests/{requestId}",
        { params: { path: { requestId } } },
      );
      if (!data || !response.ok) {
        throw new Error(messageFrom(error, "Could not load this removal request."));
      }
      return data;
    },
  });
}

export function useMandatoryRemovalAdvisorOptions(enabled: boolean) {
  return useQuery({
    queryKey: ["mandatory-removal-advisor-options"],
    enabled,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/accounts/advisors/options");
      if (!data || !response.ok) {
        throw new Error(messageFrom(error, "Could not load Advisor options."));
      }
      return data;
    },
  });
}

export function useDecideMandatoryRemovalRequest(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: MandatoryRemovalDecisionInput) => {
      const { data, error, response } = await apiClient.PATCH(
        "/api/advising/mandatory-course-removal-requests/{requestId}/decision",
        { params: { path: { requestId } }, body: input },
      );
      if (!data || !response.ok) {
        throw new Error(messageFrom(error, "Could not record this decision. Please try again."));
      }
      return data;
    },
    // Refresh on failure too: a 409 means another Coordinator already decided the request.
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["mandatory-course-removal-requests"] }),
        queryClient.invalidateQueries({
          queryKey: ["mandatory-course-removal-request", requestId],
        }),
      ]);
    },
  });
}
