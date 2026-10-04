import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";
import { notify } from "../../shared/ui/messages";
import { createOfferingErrorMessage, type CreateOfferingBody } from "./offering-form";

export type OfferingListItem =
  paths["/api/offerings"]["get"]["responses"][200]["content"]["application/json"][number];
export type OfferingDetail =
  paths["/api/offerings/{offeringId}"]["get"]["responses"][200]["content"]["application/json"];

export function useOfferings(academicTermId: string | null) {
  return useQuery({
    queryKey: ["offerings", academicTermId],
    enabled: Boolean(academicTermId),
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/offerings", {
        params: { query: { academicTermId: academicTermId! } },
      });
      if (!data || !response.ok)
        throw new Error("Could not load course offerings. Please try again.");
      return data;
    },
  });
}

export async function createOffering(body: CreateOfferingBody): Promise<OfferingDetail> {
  const { data, error, response } = await apiClient.POST("/api/offerings", { body });
  if (!data || !response.ok)
    throw new Error(
      createOfferingErrorMessage(response.status, (error as { message?: string })?.message),
    );
  return data;
}

export function useCreateOffering() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: createOffering,
    onSuccess: async (offering) => {
      notify.success(
        `Offering for ${offering.course.code} - ${offering.course.name} created successfully.`,
      );
      await cache.invalidateQueries({ queryKey: ["offerings", offering.academicTermId] });
    },
    onError: (error) => notify.error(error.message),
  });
}

export function useOfferingDetail(offeringId: string | null) {
  return useQuery({
    queryKey: ["offering", offeringId],
    enabled: Boolean(offeringId),
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/offerings/{offeringId}", {
        params: { path: { offeringId: offeringId! } },
      });
      if (!data || !response.ok)
        throw new Error(
          response.status === 404
            ? "This course offering no longer exists."
            : "Could not load the course offering. Please try again.",
        );
      return data;
    },
  });
}
