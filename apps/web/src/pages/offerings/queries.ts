import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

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
