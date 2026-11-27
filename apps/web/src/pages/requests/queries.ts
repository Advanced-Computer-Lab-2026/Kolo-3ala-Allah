import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { components, paths } from "../../shared/api/schema";

export type StaffSlotChangeRequest =
  paths["/api/requests/slot-change-requests"]["get"]["responses"][200]["content"]["application/json"][number];
export type SlotChangeReviewDetails = components["schemas"]["SlotChangeReviewDetails"];
export type SlotChangeReviewInput = NonNullable<
  paths["/api/requests/slot-change-requests/{id}/review"]["patch"]["requestBody"]
>["content"]["application/json"];

export type StaffSlotChangeRequestFilters = NonNullable<
  paths["/api/requests/slot-change-requests"]["get"]["parameters"]["query"]
>;

export type StaffCourseOption =
  paths["/api/courses"]["get"]["responses"][200]["content"]["application/json"][number];
export type StaffAdvisorOption =
  paths["/api/accounts/advisors/options"]["get"]["responses"][200]["content"]["application/json"][number];

export function useStaffSlotChangeRequests(
  enabled = true,
  filters: StaffSlotChangeRequestFilters = {},
) {
  const hasFilters = Object.values(filters).some((value) => value !== undefined && value !== "");
  return useQuery({
    queryKey: ["staff-slot-change-requests", filters],
    enabled,
    queryFn: async () => {
      const result = hasFilters
        ? await apiClient.GET("/api/requests/slot-change-requests", {
            params: { query: filters },
          })
        : await apiClient.GET("/api/requests/slot-change-requests");
      if (!result.data || !result.response.ok) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not load advising-student slot-change requests. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
  });
}

export function useStaffCourseOptions(enabled = true) {
  return useQuery({
    queryKey: ["staff-slot-change-course-options"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/courses");
      if (!result.data || !result.response.ok) {
        throw new Error("Could not load course options. Please try again.");
      }
      return result.data;
    },
  });
}

export function useStaffAdvisorOptions(enabled = true) {
  return useQuery({
    queryKey: ["staff-slot-change-advisor-options"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/accounts/advisors/options");
      if (!result.data || !result.response.ok) {
        throw new Error("Could not load Advisor options. Please try again.");
      }
      return result.data;
    },
  });
}

export function useSlotChangeReviewDetails(id: string) {
  return useQuery({
    queryKey: ["slot-change-review", id],
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/requests/slot-change-requests/{id}",
        { params: { path: { id } } },
      );
      if (!data || !response.ok) throw new Error(error?.message ?? "Could not load this request.");
      return data;
    },
  });
}

export function useReviewSlotChangeRequest(id: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (body: SlotChangeReviewInput) => {
      const { data, error, response } = await apiClient.PATCH(
        "/api/requests/slot-change-requests/{id}/review",
        { params: { path: { id } }, body },
      );
      if (!data || !response.ok) {
        if ([403, 404, 409].includes(response.status)) {
          await cache.invalidateQueries({ queryKey: ["slot-change-review", id] });
          await cache.invalidateQueries({ queryKey: ["staff-slot-change-request-details", id] });
          await cache.invalidateQueries({ queryKey: ["staff-slot-change-comparison", id] });
          await cache.invalidateQueries({ queryKey: ["staff-slot-change-requests"] });
        }
        throw new Error(error?.message ?? "Could not record this decision. Please try again.");
      }
      return data;
    },
    onSuccess: async () => {
      await Promise.all(
        [
          ["slot-change-review", id],
          ["staff-slot-change-request-details", id],
          ["staff-slot-change-comparison", id],
          ["staff-slot-change-requests"],
          ["my-slot-change-requests"],
          ["weekly-schedule"],
          ["my-schedule"],
          ["my-course-details"],
          ["profile"],
        ].map((queryKey) => cache.invalidateQueries({ queryKey })),
      );
    },
  });
}

export type StaffSlotChangeRequestDetail =
  paths["/api/requests/slot-change-requests/{id}"]["get"]["responses"][200]["content"]["application/json"];

export function useStaffSlotChangeRequestDetails(requestId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["staff-slot-change-request-details", requestId],
    enabled: enabled && requestId !== null,
    // A deep link to an unknown or unavailable request (4xx) fails at once instead of retrying.
    retry: (failureCount, error) => {
      const status = (error as Error & { status?: number }).status;
      return (status === undefined || status >= 500) && failureCount < 2;
    },
    queryFn: async () => {
      if (!requestId) throw new Error("Select a slot-change request to view its details.");
      const result = await apiClient.GET("/api/requests/slot-change-requests/{id}", {
        params: { path: { id: requestId } },
      });
      if (!result.data || !result.response.ok) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : "Could not load slot-change request details. Please try again.";
        throw Object.assign(new Error(message), { status: result.response.status });
      }
      return result.data;
    },
  });
}

export type SlotChangeComparison =
  paths["/api/requests/slot-change-requests/{id}/comparison"]["get"]["responses"][200]["content"]["application/json"];

export function useSlotChangeComparison(requestId: string) {
  return useQuery({
    queryKey: ["staff-slot-change-comparison", requestId],
    enabled: Boolean(requestId),
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/slot-change-requests/{id}/comparison", {
        params: { path: { id: requestId } },
      });
      if (!result.data || !result.response.ok) {
        throw new Error(result.error?.message ?? "Could not compare slots. Please try again.");
      }
      return result.data;
    },
  });
}
