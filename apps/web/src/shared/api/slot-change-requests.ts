import { apiClient } from "./client";
import type { paths } from "./schema";

export type WithdrawSlotChangeRequestView =
  paths["/api/requests/slot-change-requests/{id}/withdraw"]["patch"]["responses"][200]["content"]["application/json"];

export async function withdrawSlotChangeRequest(requestId: string) {
  const result = await apiClient.PATCH("/api/requests/slot-change-requests/{id}/withdraw", {
    params: { path: { id: requestId } },
  });
  if (!result.data || !result.response.ok) {
    const responseError = result.error;
    const message =
      responseError && typeof responseError === "object" && "message" in responseError
        ? String(responseError.message)
        : "Could not withdraw this slot-change request. Please try again.";
    throw new Error(message);
  }
  return result.data;
}
