import type { paths } from "./schema";

export type ReservationConflict = NonNullable<
  paths["/api/rooms/{roomId}"]["patch"]["responses"][409]["content"]["application/json"]["conflicts"]
>[number];
export class RoomManagementError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly conflicts: ReservationConflict[] = [],
  ) {
    super(message);
  }
}
export function reservationConflicts(value: unknown): ReservationConflict[] {
  if (
    !value ||
    typeof value !== "object" ||
    !("conflicts" in value) ||
    !Array.isArray(value.conflicts)
  )
    return [];
  return value.conflicts.filter(
    (item): item is ReservationConflict =>
      item &&
      typeof item === "object" &&
      ["reservationId", "roomId", "roomCode", "startsAt", "endsAt"].every(
        (key) => typeof item[key] === "string",
      ) &&
      /^[a-f\d]{24}$/i.test(item.reservationId) &&
      /^[a-f\d]{24}$/i.test(item.roomId) &&
      Number.isFinite(Date.parse(item.startsAt)) &&
      Number.isFinite(Date.parse(item.endsAt)),
  );
}
/** Preserve structured reservation conflicts without changing existing non-room errors. */
export function roomReservationError(status: number, body: unknown) {
  const conflicts = status === 409 ? reservationConflicts(body) : [];
  if (!conflicts.length) return null;
  return new RoomManagementError(
    status,
    body && typeof body === "object" && "message" in body && typeof body.message === "string"
      ? body.message
      : "Confirmed room reservations prevent this change.",
    conflicts,
  );
}
