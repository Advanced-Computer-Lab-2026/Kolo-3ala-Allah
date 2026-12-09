import { apiClient } from "./client";
import type { paths } from "./schema";
import { RoomManagementError, reservationConflicts } from "./room-conflicts";

export type StaffRoomPage =
  paths["/api/rooms"]["get"]["responses"][200]["content"]["application/json"];
export type StaffRoom = StaffRoomPage["items"][number];
export type RoomCatalogueFilters = NonNullable<paths["/api/rooms"]["get"]["parameters"]["query"]>;
export type RoomDiscovery =
  paths["/api/rooms/discovery"]["get"]["responses"][200]["content"]["application/json"];
export type RoomCandidate = RoomDiscovery["items"][number];
export type CreateRoom = paths["/api/rooms"]["post"]["requestBody"]["content"]["application/json"];
export type EditRoom =
  paths["/api/rooms/{roomId}"]["patch"]["requestBody"]["content"]["application/json"];
export type StaffRoomPolicy =
  paths["/api/rooms/policy"]["get"]["responses"][200]["content"]["application/json"];
export type EditRoomPolicy =
  paths["/api/rooms/policy"]["put"]["requestBody"]["content"]["application/json"];
export type StaffReservationPage =
  paths["/api/rooms/staff/reservations"]["get"]["responses"][200]["content"]["application/json"];
export type StaffReservation = StaffReservationPage["items"][number];
export type StaffReservationFilters = NonNullable<
  paths["/api/rooms/staff/reservations"]["get"]["parameters"]["query"]
>;
export type RoomBlockPage =
  paths["/api/rooms/staff/blocks"]["get"]["responses"][200]["content"]["application/json"];
export type RoomBlock = RoomBlockPage["items"][number];
export type RoomBlockFilters = NonNullable<
  paths["/api/rooms/staff/blocks"]["get"]["parameters"]["query"]
>;
export type CreateRoomBlock =
  paths["/api/rooms/staff/blocks"]["post"]["requestBody"]["content"]["application/json"];

function result<T>(
  value: { data?: T | undefined; error?: unknown; response: Response },
  fallback: string,
): T {
  if (value.data && value.response.ok) return value.data;
  const error = value.error;
  throw new RoomManagementError(
    value.response.status,
    error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : fallback,
    reservationConflicts(error),
  );
}
const timeout = () => AbortSignal.timeout(20_000);
export const staffRoomErrorMessage = (error: unknown) =>
  error instanceof RoomManagementError
    ? error.message
    : "The result could not be confirmed. Refresh the relevant list before retrying.";
export const getStaffRooms = async (query: RoomCatalogueFilters, signal?: AbortSignal) =>
  result(
    await apiClient.GET("/api/rooms", { params: { query }, ...(signal ? { signal } : {}) }),
    "Could not load rooms.",
  );
export const getStaffRoom = async (roomId: string, signal?: AbortSignal) =>
  result(
    await apiClient.GET("/api/rooms/{roomId}", {
      params: { path: { roomId } },
      ...(signal ? { signal } : {}),
    }),
    "Could not load this room.",
  );
export const getRoomCandidates = async (offset: number, signal?: AbortSignal, q?: string) =>
  result(
    await apiClient.GET("/api/rooms/discovery", {
      params: { query: { limit: 10, offset, ...(q ? { q } : {}) } },
      ...(signal ? { signal } : {}),
    }),
    "Could not discover teaching rooms.",
  );
export const createStaffRoom = async (body: CreateRoom) =>
  result(
    await apiClient.POST("/api/rooms", { body, signal: timeout() }),
    "Could not create the room.",
  );
export const editStaffRoom = async ({ id, body }: { id: string; body: EditRoom }) =>
  result(
    await apiClient.PATCH("/api/rooms/{roomId}", {
      params: { path: { roomId: id } },
      body,
      signal: timeout(),
    }),
    "Could not save the room.",
  );
export const reviewStaffRoom = async ({ id, revision }: { id: string; revision: number }) =>
  result(
    await apiClient.POST("/api/rooms/{roomId}/review", {
      params: { path: { roomId: id } },
      body: { revision },
      signal: timeout(),
    }),
    "Could not enable booking.",
  );
export const getStaffRoomPolicy = async (signal?: AbortSignal) =>
  result(
    await apiClient.GET("/api/rooms/policy", signal ? { signal } : {}),
    "Could not load booking limits.",
  );
export const editStaffRoomPolicy = async (body: EditRoomPolicy) =>
  result(
    await apiClient.PUT("/api/rooms/policy", { body, signal: timeout() }),
    "Could not save booking limits.",
  );
export const getStaffReservations = async (query: StaffReservationFilters, signal?: AbortSignal) =>
  result(
    await apiClient.GET("/api/rooms/staff/reservations", {
      params: { query },
      ...(signal ? { signal } : {}),
    }),
    "Could not load reservations.",
  );
export const cancelStaffReservation = async ({ id, reason }: { id: string; reason: string }) =>
  result(
    await apiClient.POST("/api/rooms/staff/reservations/{reservationId}/cancel", {
      params: { path: { reservationId: id } },
      body: { reason },
      signal: timeout(),
    }),
    "Could not cancel this reservation.",
  );
export const getStaffBlocks = async (query: RoomBlockFilters, signal?: AbortSignal) =>
  result(
    await apiClient.GET("/api/rooms/staff/blocks", {
      params: { query },
      ...(signal ? { signal } : {}),
    }),
    "Could not load closures.",
  );
export const createStaffBlock = async (body: CreateRoomBlock) =>
  result(
    await apiClient.POST("/api/rooms/staff/blocks", { body, signal: timeout() }),
    "Could not create the closure.",
  );
export const removeStaffBlock = async ({ id, reason }: { id: string; reason: string }) =>
  result(
    await apiClient.POST("/api/rooms/staff/blocks/{blockId}/remove", {
      params: { path: { blockId: id } },
      body: { reason },
      signal: timeout(),
    }),
    "Could not remove this closure.",
  );

export type ReservationPermissionInput = NonNullable<
  paths["/api/rooms/{roomId}/permissions"]["put"]["requestBody"]
>["content"]["application/json"];
export async function setRoomReservationPermissions(id: string, body: ReservationPermissionInput) {
  return result(
    await apiClient.PUT("/api/rooms/{roomId}/permissions", {
      params: { path: { roomId: id } },
      body,
      signal: timeout(),
    }),
    "Could not save booking permissions.",
  );
}
export async function inspectRoomAvailability(id: string, date: string, signal?: AbortSignal) {
  return result(
    await apiClient.GET("/api/rooms/{roomId}/calculated-availability", {
      params: { path: { roomId: id }, query: { date } },
      ...(signal ? { signal } : {}),
    }),
    "Could not calculate free time.",
  );
}

export async function inspectWeeklyRoomAvailability(id: string, signal?: AbortSignal) {
  return result(
    await apiClient.GET("/api/rooms/{roomId}/weekly-availability", {
      params: { path: { roomId: id } },
      ...(signal ? { signal } : {}),
    }),
    "Could not calculate weekly free time.",
  );
}
