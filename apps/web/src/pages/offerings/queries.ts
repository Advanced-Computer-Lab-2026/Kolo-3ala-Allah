import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { roomReservationError } from "../../shared/api/room-conflicts";
import { notify } from "../../shared/ui/messages";
import type { paths } from "../../shared/api/schema";
import { createOfferingErrorMessage, type CreateOfferingBody } from "./offering-form";
import { publicationErrorMessage, publicationSuccessMessage } from "./offering-publication";

export type OfferingListItem =
  paths["/api/offerings"]["get"]["responses"][200]["content"]["application/json"][number];
export type OfferingDetail =
  paths["/api/offerings/{offeringId}"]["get"]["responses"][200]["content"]["application/json"];
export type UpdateOfferingBody = NonNullable<
  paths["/api/offerings/{offeringId}"]["patch"]["requestBody"]
>["content"]["application/json"];
export type DuplicateOfferingsBody = NonNullable<
  paths["/api/offerings/duplications"]["post"]["requestBody"]
>["content"]["application/json"];
export type DuplicateOfferingsResult =
  paths["/api/offerings/duplications"]["post"]["responses"][200]["content"]["application/json"];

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
    throw (
      roomReservationError(response.status, error) ??
      new Error(
        createOfferingErrorMessage(response.status, (error as { message?: string })?.message),
      )
    );
  return data;
}

function duplicateOfferingsErrorMessage(status: number, message?: string) {
  if (status === 401)
    return "Your session has expired. Sign in again before duplicating offerings.";
  if (status === 403)
    return message === "Untrusted request origin."
      ? "This page could not be verified. Reload it and try again."
      : "You do not have permission to duplicate course offerings.";
  if (status === 400 && message) return message;
  return "Could not duplicate course offerings. Please try again.";
}

export async function duplicateOfferings(
  body: DuplicateOfferingsBody,
): Promise<DuplicateOfferingsResult> {
  const { data, error, response } = await apiClient
    .POST("/api/offerings/duplications", { body })
    .catch(() => {
      throw new Error(
        "Could not reach the server. Check your connection and try duplicating again.",
      );
    });
  if (!data || !response.ok)
    throw new Error(
      duplicateOfferingsErrorMessage(response.status, (error as { message?: string })?.message),
    );
  return data;
}

export function useDuplicateOfferings() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: duplicateOfferings,
    onSuccess: async (result) => {
      const copied = result.copied.length;
      notify.success(
        copied === 0
          ? "No course offerings were copied."
          : `Copied ${copied} unpublished course offering${copied === 1 ? "" : "s"}.`,
      );
      await cache.invalidateQueries({ queryKey: ["offerings", result.targetTerm.id] });
    },
    onError: (error) => notify.error(error.message),
  });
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

function updateOfferingErrorMessage(status: number, message?: string) {
  if (status === 401) return "Your session has expired. Sign in again before saving.";
  if (status === 403)
    return message === "Untrusted request origin."
      ? "This page could not be verified. Reload it and try again."
      : "You do not have permission to update course offerings.";
  if (status === 404)
    return "This course offering no longer exists. Reload the list and try again.";
  if ((status === 400 || status === 409) && message) return message;
  if (status === 400) return "Check the offering details and try again.";
  return "Could not update the course offering. Please try again.";
}

export async function updateOffering({
  offeringId,
  body,
}: {
  offeringId: string;
  body: UpdateOfferingBody;
}) {
  const { data, error, response } = await apiClient
    .PATCH("/api/offerings/{offeringId}", {
      params: { path: { offeringId } },
      body,
    })
    .catch(() => {
      throw new Error("Could not reach the server. Check your connection and try saving again.");
    });
  if (!data || !response.ok)
    throw (
      roomReservationError(response.status, error) ??
      new Error(
        updateOfferingErrorMessage(response.status, (error as { message?: string })?.message),
      )
    );
  return data;
}

export function useUpdateOffering(academicTermId: string | null) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateOffering,
    onSuccess: async (offering) => {
      notify.success(`${offering.course.code} was updated.`);
      cache.setQueryData(["offering", offering.id], offering);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["offerings", academicTermId] }),
        cache.invalidateQueries({ queryKey: ["offering", offering.id] }),
      ]);
    },
  });
}

export type OfferingPublicationBody = NonNullable<
  paths["/api/offerings/{offeringId}/publication"]["patch"]["requestBody"]
>["content"]["application/json"];

export async function setOfferingPublication({
  offeringId,
  published,
}: { offeringId: string } & OfferingPublicationBody) {
  const { data, error, response } = await apiClient
    .PATCH("/api/offerings/{offeringId}/publication", {
      params: { path: { offeringId } },
      body: { published },
    })
    .catch(() => {
      throw new Error("Could not reach the server. Check your connection and try again.");
    });
  if (!data || !response.ok)
    throw (
      roomReservationError(response.status, error) ??
      new Error(publicationErrorMessage(response.status, (error as { message?: string })?.message))
    );
  return data;
}

export function offeringPublicationMutation(cache: QueryClient, academicTermId: string | null) {
  return {
    mutationFn: setOfferingPublication,
    onSuccess: async (offering: OfferingDetail) => {
      notify.success(publicationSuccessMessage(offering.course.code, offering.published));
      cache.setQueryData(["offering", offering.id], offering);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["offerings", academicTermId] }),
        cache.invalidateQueries({ queryKey: ["offering", offering.id] }),
      ]);
    },
    onError: (error: Error) => notify.error(error.message),
  };
}

export function useSetOfferingPublication(academicTermId: string | null) {
  return useMutation(offeringPublicationMutation(useQueryClient(), academicTermId));
}

function deleteOfferingErrorMessage(
  status: number,
  message?: string,
  resource = "course offering",
) {
  if (status === 401) return "Your session has expired. Sign in again before deleting.";
  if (status === 403)
    return message === "Untrusted request origin."
      ? "This page could not be verified. Reload it and try again."
      : "You do not have permission to delete course offerings.";
  if (status === 404)
    return message === "Course offering slot not found."
      ? "This slot no longer exists. Reload the offering to see its current slots."
      : "This course offering no longer exists. Reload the list and try again.";
  if ((status === 400 || status === 409) && message) return message;
  return `Could not delete the ${resource}. Please try again.`;
}

export async function deleteOffering({
  offeringId,
  academicTermId,
  courseCode,
}: {
  offeringId: string;
  academicTermId: string;
  courseCode: string;
}) {
  const { error, response } = await apiClient
    .DELETE("/api/offerings/{offeringId}", {
      params: { path: { offeringId } },
    })
    .catch(() => {
      throw new Error("Could not reach the server. Check your connection and try deleting again.");
    });
  if (!response.ok)
    throw new Error(
      deleteOfferingErrorMessage(response.status, (error as { message?: string })?.message),
    );
  return { offeringId, academicTermId, courseCode };
}

export function useDeleteOffering() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: deleteOffering,
    onSuccess: async ({ offeringId, academicTermId, courseCode }) => {
      notify.success(`${courseCode} offering was deleted.`);
      cache.setQueryData<OfferingListItem[]>(["offerings", academicTermId], (offerings) =>
        offerings?.filter((offering) => offering.id !== offeringId),
      );
      cache.setQueryData(["offering", offeringId], null);
      await cache.invalidateQueries({ queryKey: ["offerings", academicTermId] });
    },
  });
}

export async function deleteOfferingSlot({
  offeringId,
  slotId,
}: {
  offeringId: string;
  slotId: string;
}) {
  const { data, error, response } = await apiClient
    .DELETE("/api/offerings/{offeringId}/slots/{slotId}", {
      params: { path: { offeringId, slotId } },
    })
    .catch(() => {
      throw new Error("Could not reach the server. Check your connection and try deleting again.");
    });
  if (!data || !response.ok)
    throw new Error(
      deleteOfferingErrorMessage(response.status, (error as { message?: string })?.message, "slot"),
    );
  return data;
}

export function useDeleteOfferingSlot(academicTermId: string | null) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: deleteOfferingSlot,
    onSuccess: async (offering) => {
      notify.success(`${offering.course.code} slot was deleted.`);
      cache.setQueryData(["offering", offering.id], offering);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["offerings", academicTermId] }),
        cache.invalidateQueries({ queryKey: ["offering", offering.id] }),
      ]);
    },
  });
}
