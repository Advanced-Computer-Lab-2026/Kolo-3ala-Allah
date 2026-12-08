import type { paths } from "./schema";
import { apiClient } from "./client";

export type RoomPolicy =
  paths["/api/rooms/booking-policy"]["get"]["responses"][200]["content"]["application/json"];
export type RoomSearch = paths["/api/rooms/availability"]["get"]["parameters"]["query"];
export type RoomAvailability =
  paths["/api/rooms/availability"]["get"]["responses"][200]["content"]["application/json"];
export type AvailableRoom = RoomAvailability["items"][number];
export type RoomBooking =
  paths["/api/rooms/reservations"]["post"]["requestBody"]["content"]["application/json"];
export type RoomReservation =
  paths["/api/rooms/reservations"]["post"]["responses"][201]["content"]["application/json"];
export type ReservationPage =
  paths["/api/rooms/reservations"]["get"]["responses"][200]["content"]["application/json"];
export type ReservationFilters = NonNullable<
  paths["/api/rooms/reservations"]["get"]["parameters"]["query"]
>;

export class RoomApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
function failed(response: Response, error: unknown, fallback: string) {
  return new RoomApiError(
    response.status,
    error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : fallback,
  );
}
export function roomErrorMessage(error: unknown, fallback: string) {
  return error instanceof RoomApiError ? error.message : fallback;
}
export async function getRoomPolicy(signal?: AbortSignal) {
  const result = await apiClient.GET("/api/rooms/booking-policy", signal ? { signal } : {});
  if (!result.data || !result.response.ok)
    throw failed(result.response, result.error, "Could not load booking rules.");
  return result.data;
}
export async function getRoomAvailability(query: RoomSearch, signal?: AbortSignal) {
  const result = await apiClient.GET("/api/rooms/availability", {
    params: { query },
    ...(signal ? { signal } : {}),
  });
  if (!result.data || !result.response.ok)
    throw failed(result.response, result.error, "Could not load room availability.");
  return result.data;
}
export async function getMyRoomReservations(query: ReservationFilters, signal?: AbortSignal) {
  const result = await apiClient.GET("/api/rooms/reservations", {
    params: { query },
    ...(signal ? { signal } : {}),
  });
  if (!result.data || !result.response.ok)
    throw failed(result.response, result.error, "Could not load your reservations.");
  return result.data;
}
export async function reserveRoom(body: RoomBooking) {
  const result = await apiClient.POST("/api/rooms/reservations", {
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!result.data || !result.response.ok)
    throw failed(result.response, result.error, "Could not confirm your reservation.");
  return result.data;
}
export async function cancelRoomReservation(id: string, reason: string) {
  const result = await apiClient.POST("/api/rooms/reservations/{reservationId}/cancel", {
    params: { path: { reservationId: id } },
    body: reason.trim() ? { reason: reason.trim() } : {},
    signal: AbortSignal.timeout(20_000),
  });
  if (!result.data || !result.response.ok)
    throw failed(result.response, result.error, "Could not cancel your reservation.");
  return result.data;
}
