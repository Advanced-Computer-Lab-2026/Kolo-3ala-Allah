import type { ClientSession } from "mongoose";
import { cairoDay, cairoLocalParts } from "../../infrastructure/cairo-time.js";
import { freeRoomIntervals } from "./intervals.js";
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
export const reservationConflictView = (
  reservation: { _id: { toString(): string }; roomId: string; startsAt: Date; endsAt: Date },
  code: string,
): TimetableConflict => ({
  reservationId: reservation._id.toString(),
  roomId: reservation.roomId,
  roomCode: code,
  startsAt: reservation.startsAt.toISOString(),
  endsAt: reservation.endsAt.toISOString(),
});
/** Validate the candidate without writing; compatible metadata edits retain bookings. */
export async function assertRoomChangePreservesReservations(
  current: { _id: { toString(): string }; code: string; capacity: number },
  candidate: {
    code: string;
    capacity: number;
    active: boolean;
    aliasKeys: string[];
    openingHours: readonly { day: number; startTime: string; endTime: string }[];
  },
  session: ClientSession,
  now = new Date(),
) {
  const reservations = await RoomReservation.find({
    roomId: current._id.toString(),
    status: "confirmed",
    endsAt: { $gt: now },
  })
    .session(session)
    .lean();
  const teachingByDate = new Map<string, Awaited<ReturnType<typeof getPublishedRoomOccupancy>>>();
  const openingByDate = new Map<string, ReturnType<typeof freeRoomIntervals>>();
  const conflicts: TimetableConflict[] = [];
  for (const reservation of reservations) {
    const date = cairoLocalParts(reservation.startsAt).date;
    if (!openingByDate.has(date)) {
      const day = cairoDay(date);
      const open = candidate.openingHours
        .filter((hours) => hours.day === day.day)
        .flatMap((hours) => day.wallRanges(hours.startTime, hours.endTime));
      openingByDate.set(date, freeRoomIntervals(open, [], 0));
    }
    const fitsOpening = openingByDate
      .get(date)!
      .some(
        (range) => range.startsAt <= reservation.startsAt && range.endsAt >= reservation.endsAt,
      );
    if (!teachingByDate.has(date))
      teachingByDate.set(date, await getPublishedRoomOccupancy(date, candidate.aliasKeys, session));
    const hasClash = teachingByDate
      .get(date)!
      .some((slot) => slot.startsAt < reservation.endsAt && slot.endsAt > reservation.startsAt);
    const fitsCapacity =
      reservation.attendance == null
        ? candidate.capacity >= current.capacity
        : candidate.capacity >= reservation.attendance;
    if (!candidate.active || !fitsCapacity || !fitsOpening || hasClash)
      conflicts.push(reservationConflictView(reservation, current.code));
  }
  if (conflicts.length) throw new RoomReservationConflictError(conflicts);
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
        conflicts.push(reservationConflictView(reservation, room.code));
    }
  }
  if (conflicts.length) throw new RoomReservationConflictError(conflicts);
}
