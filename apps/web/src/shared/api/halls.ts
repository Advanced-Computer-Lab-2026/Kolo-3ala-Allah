import { apiClient } from "./client";
import type { paths } from "./schema";
import { RoomApiError, type RoomSearch } from "./rooms";
export type HallBooking =
  paths["/api/rooms/hall-requests"]["post"]["requestBody"]["content"]["application/json"];
export type HallRequest =
  paths["/api/rooms/hall-requests"]["post"]["responses"][201]["content"]["application/json"];
export type HallFilters = NonNullable<
  paths["/api/rooms/hall-requests"]["get"]["parameters"]["query"]
>;
export type HallDecision =
  paths["/api/rooms/hall-requests/{requestId}/decision"]["post"]["requestBody"]["content"]["application/json"];
function result<T>(value: { data?: T; response: Response; error?: unknown }): T {
  if (value.data && value.response.ok) return value.data;
  const error = value.error;
  throw new RoomApiError(
    value.response.status,
    error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : "Could not complete the hall request. Please try again.",
  );
}
export async function findHalls(query: RoomSearch, signal?: AbortSignal) {
  return result(
    await apiClient.GET("/api/rooms/hall-requests/availability", {
      params: { query },
      ...(signal ? { signal } : {}),
    }),
  );
}
export async function listHallRequests(query: HallFilters, signal?: AbortSignal) {
  return result(
    await apiClient.GET("/api/rooms/hall-requests", {
      params: { query },
      ...(signal ? { signal } : {}),
    }),
  );
}
export async function submitHallRequest(body: HallBooking) {
  return result(
    await apiClient.POST("/api/rooms/hall-requests", { body, signal: AbortSignal.timeout(20000) }),
  );
}
export async function decideHallRequest(id: string, body: HallDecision) {
  return result(
    await apiClient.POST("/api/rooms/hall-requests/{requestId}/decision", {
      params: { path: { requestId: id } },
      body,
      signal: AbortSignal.timeout(20000),
    }),
  );
}
export async function withdrawHallRequest(id: string, revision: number) {
  return result(
    await apiClient.POST("/api/rooms/hall-requests/{requestId}/withdraw", {
      params: { path: { requestId: id } },
      body: { revision },
      signal: AbortSignal.timeout(20000),
    }),
  );
}
