import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type StaffSlotChangeRequest =
  paths["/api/requests/slot-change-requests"]["get"]["responses"][200]["content"]["application/json"][number];

export function useStaffSlotChangeRequests(enabled = true) {
  return useQuery({
    queryKey: ["staff-slot-change-requests"],
    enabled,
    queryFn: async () => {
      const result = await apiClient.GET("/api/requests/slot-change-requests");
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
