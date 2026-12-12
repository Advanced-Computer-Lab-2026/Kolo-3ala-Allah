import { queryOptions } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

type EventPath = paths["/api/events"];
type EventDetailPath = paths["/api/events/{eventId}"];
type SchedulePath = paths["/api/events/{eventId}/schedule"];
type AttendeesPath = paths["/api/events/{eventId}/attendees"];
type AttendeePath = paths["/api/events/{eventId}/attendees/{attendeeId}"];

export type AdvisorEventSummary =
  EventPath["get"]["responses"][200]["content"]["application/json"]["items"][number];
export type AdvisorEvent = EventDetailPath["get"]["responses"][200]["content"]["application/json"];
export type EventAttendee = AdvisorEvent["attendees"][number];
export type EventInput = EventPath["post"]["requestBody"]["content"]["application/json"];
export type EventScheduleInput = SchedulePath["put"]["requestBody"]["content"]["application/json"];
export type AttendeeInput =
  AttendeesPath["post"]["requestBody"]["content"]["application/json"]["attendees"][number];
export type AttendeeUpdate = AttendeePath["patch"]["requestBody"]["content"]["application/json"];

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

export async function saveAdvisorEvent(
  body: {
    title: string;
    description: string;
    startsAt?: string;
    endsAt?: string;
  },
  eventId?: string,
) {
  return eventId
    ? eventResult(
        await apiClient.PATCH("/api/events/{eventId}", {
          params: { path: { eventId } },
          body: { title: body.title, description: body.description },
        }),
      )
    : eventResult(await apiClient.POST("/api/events", { body }));
}

export async function scheduleEvent(eventId: string, body: EventScheduleInput) {
  return eventResult(
    await apiClient.PUT("/api/events/{eventId}/schedule", {
      params: { path: { eventId } },
      body,
    }),
  );
}

export async function importAttendees(
  eventId: string,
  attendees: AttendeeInput[],
  mode: "append" | "replace" = "append",
) {
  return eventResult(
    await apiClient.POST("/api/events/{eventId}/attendees", {
      params: { path: { eventId } },
      body: { mode, attendees },
    }),
  );
}

export async function updateAttendee(eventId: string, attendeeId: string, body: AttendeeUpdate) {
  return eventResult(
    await apiClient.PATCH("/api/events/{eventId}/attendees/{attendeeId}", {
      params: { path: { eventId, attendeeId } },
      body,
    }),
  );
}

export async function removeAttendee(eventId: string, attendeeId: string) {
  return eventResult(
    await apiClient.DELETE("/api/events/{eventId}/attendees/{attendeeId}", {
      params: { path: { eventId, attendeeId } },
    }),
  );
}
