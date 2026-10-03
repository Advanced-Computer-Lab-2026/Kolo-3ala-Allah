import { useMutation } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";
import { createTermErrorMessage, type CreateTermBody } from "./term-form";

export async function createTerm(body: CreateTermBody) {
  const { data, error, response } = await apiClient.POST("/api/terms", { body });
  if (!data || !response.ok)
    throw new Error(
      createTermErrorMessage(response.status, (error as { message?: string })?.message),
    );
  return data;
}

export function useCreateTerm() {
  return useMutation({
    mutationFn: createTerm,
    onSuccess: (term) => notify.success(`${term.name} (${term.academicYear}) was created.`),
    onError: (error) => notify.error(error.message),
  });
}
