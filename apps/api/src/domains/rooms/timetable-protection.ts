import type { ClientSession } from "mongoose";
import { cairoLocalParts } from "../../infrastructure/cairo-time.js";
import { getPublishedRoomOccupancy } from "../offerings/room-occupancy.js";
import { Room } from "./model.js";
import { RoomReservation } from "./occupancy-model.js";
import type { TimetableConflict } from "./conflict-contract.js";

export class RoomReservationConflictError extends Error {
  constructor(readonly conflicts: TimetableConflict[]) {
    super(
      "This change conflicts with confirmed room reservations. Cancel the affected reservations explicitly before retrying.",
    );
  }
}
const conflictView = (
  reservation: { _id: { toString(): string }; roomId: string; startsAt: Date; endsAt: Date },
  code: string,
): TimetableConflict => ({
  reservationId: reservation._id.toString(),
  roomId: reservation.roomId,
  roomCode: code,
  startsAt: reservation.startsAt.toISOString(),
  endsAt: reservation.endsAt.toISOString(),
});
/** Conservative protection until Step 5 adds field-specific room-change checks. */
export async function assertRoomHasNoActiveReservations(
  roomId: string,
  session: ClientSession,
  now = new Date(),
) {
  const reservations = await RoomReservation.find({
    roomId,
    status: "confirmed",
    endsAt: { $gt: now },
  })
    .session(session)
    .lean();
  if (reservations.length) {
    const room = await Room.findById(roomId).session(session).lean();
    throw new RoomReservationConflictError(
      reservations.map((reservation) => conflictView(reservation, room?.code ?? roomId)),
    );
  }
}
/** Runs after teaching writes, before commit, under the shared catalogue lock. */
export async function assertRoomReservationsFitTeaching(session: ClientSession, now = new Date()) {
  const reservations = await RoomReservation.find({ status: "confirmed", endsAt: { $gt: now } })
    .session(session)
    .lean();
  if (!reservations.length) return;
  const rooms = await Room.find({
    _id: { $in: reservations.map((reservation) => reservation.roomId) },
  })
    .session(session)
    .lean();
  const byId = new Map(rooms.map((room) => [room._id.toString(), room]));
  const byDate = new Map<string, typeof reservations>();
  for (const reservation of reservations) {
    const date = cairoLocalParts(reservation.startsAt).date;
    byDate.set(date, [...(byDate.get(date) ?? []), reservation]);
  }
  const conflicts: TimetableConflict[] = [];
  for (const [date, bookings] of byDate) {
    const teaching = await getPublishedRoomOccupancy(
      date,
      rooms.flatMap((room) => room.aliasKeys),
      session,
    );
    for (const reservation of bookings) {
      const room = byId.get(reservation.roomId);
      if (
        room &&
        teaching.some(
          (slot) =>
            room.aliasKeys.includes(slot.roomLabel.trim().toLowerCase()) &&
            slot.startsAt < reservation.endsAt &&
            slot.endsAt > reservation.startsAt,
        )
      )
        conflicts.push(conflictView(reservation, room.code));
    }
  }
  if (conflicts.length) throw new RoomReservationConflictError(conflicts);
}
