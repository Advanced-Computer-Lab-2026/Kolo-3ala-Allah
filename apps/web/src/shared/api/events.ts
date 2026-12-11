import { queryOptions } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

type EventPath = paths["/api/events"];
type EventDetailPath = paths["/api/events/{eventId}"];
export type AdvisorEvent = EventDetailPath["get"]["responses"][200]["content"]["application/json"];
export type EventInput = EventPath["post"]["requestBody"]["content"]["application/json"];

function eventResult<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.data && result.response.ok) return result.data;
  const { error } = result;
  throw new Error(
    error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : "Could not complete the event operation. Please try again.",
  );
}

export const eventQueryKey = ["advisor-events"] as const;

export function advisorEventsQuery(userId: string) {
  return queryOptions({
    queryKey: [...eventQueryKey, userId, "list"],
    queryFn: async ({ signal }) => eventResult(await apiClient.GET("/api/events", { signal })),
    refetchInterval: 30_000,
    retry: false,
  });
}

export function advisorEventQuery(userId: string, eventId: string) {
  return queryOptions({
    queryKey: [...eventQueryKey, userId, "detail", eventId],
    queryFn: async ({ signal }) =>
      eventResult(
        await apiClient.GET("/api/events/{eventId}", { params: { path: { eventId } }, signal }),
      ),
    refetchInterval: 30_000,
    retry: false,
  });
}

export async function saveAdvisorEvent(body: EventInput, eventId?: string) {
  return eventId
    ? eventResult(
        await apiClient.PATCH("/api/events/{eventId}", { params: { path: { eventId } }, body }),
      )
    : eventResult(await apiClient.POST("/api/events", { body }));
}
