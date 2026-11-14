import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

export type CompleteSwapRequestView =
  paths["/api/requests/swap-requests/{id}/complete"]["post"]["responses"][200]["content"]["application/json"];

export function useCompleteSwapRequest(onCompleted?: (result: CompleteSwapRequestView) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const result = await apiClient.POST("/api/requests/swap-requests/{id}/complete", {
        params: { path: { id: requestId } },
      });
      if (!result.response.ok || !result.data) {
        const responseError = result.error;
        const message =
          responseError && typeof responseError === "object" && "message" in responseError
            ? String(responseError.message)
            : result.response.status === 409
              ? "Another student completed this swap or it is no longer eligible. Refresh the list and try again."
              : "Could not complete this swap. Please try again.";
        throw new Error(message);
      }
      return result.data;
    },
    onSuccess: async (result) => {
      onCompleted?.(result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["eligible-swap-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["my-swap-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["swap-destinations"] }),
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule", "me"] }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["eligible-swap-requests"] });
    },
  });
}
