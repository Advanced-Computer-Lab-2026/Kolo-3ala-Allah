import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { roomReservationError } from "../../shared/api/room-conflicts";
import { notify } from "../../shared/ui/messages";
import {
  createTermErrorMessage,
  updateTermErrorMessage,
  type CreateTermBody,
  type UpdateTermBody,
} from "./term-form";

export async function createTerm(body: CreateTermBody) {
  const { data, error, response } = await apiClient.POST("/api/terms", { body });
  if (!data || !response.ok)
    throw (
      roomReservationError(response.status, error) ??
      new Error(createTermErrorMessage(response.status, (error as { message?: string })?.message))
    );
  return data;
}

export function useCreateTerm() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: createTerm,
    onSuccess: async (term) => {
      notify.success(`${term.name} (${term.academicYear}) was created.`);
      await cache.invalidateQueries({ queryKey: ["terms"] });
    },
    onError: (error) => notify.error(error.message),
  });
}

export function useTerms(enabled: boolean) {
  return useQuery({
    queryKey: ["terms"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/terms");
      if (!data || !response.ok)
        throw new Error("Could not load academic terms. Please try again.");
      return data;
    },
  });
}

export async function updateTerm({ termId, body }: { termId: string; body: UpdateTermBody }) {
  const { data, error, response } = await apiClient.PATCH("/api/terms/{termId}", {
    params: { path: { termId } },
    body,
  });
  if (!data || !response.ok)
    throw (
      roomReservationError(response.status, error) ??
      new Error(updateTermErrorMessage(response.status, (error as { message?: string })?.message))
    );
  return data;
}

export function useUpdateTerm() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateTerm,
    onSuccess: async (term) => {
      notify.success(`${term.name} (${term.academicYear}) was updated.`);
      await cache.invalidateQueries({ queryKey: ["terms"] });
    },
    onError: (error) => notify.error(error.message),
  });
}
