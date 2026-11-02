import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type StaffSlotChangeRequest =
  paths["/api/requests/slot-change-requests"]["get"]["responses"][200]["content"]["application/json"][number];
export type StaffSlotChangeRequestDetail =
  paths["/api/requests/slot-change-requests/{id}"]["get"]["responses"][200]["content"]["application/json"];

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

export function useStaffSlotChangeRequestDetails(requestId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["staff-slot-change-request-details", requestId],
    enabled: enabled && requestId !== null,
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
        throw new Error(message);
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
