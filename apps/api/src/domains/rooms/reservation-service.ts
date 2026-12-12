import { HallRequest } from "./hall-request-model.js";
import { reservationOpeningHours } from "./reservation-hours.js";
import { createHash } from "node:crypto";
import type { ClientSession, InferSchemaType } from "mongoose";
import { canAuthenticate } from "../accounts/policy.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { getPublishedRoomOccupancy } from "../offerings/room-occupancy.js";
import { cairoDay, cairoLocalParts } from "../../infrastructure/cairo-time.js";
import { freeRoomIntervals } from "./intervals.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { roomService } from "./service.js";
import { notifyRoomReservation } from "./reservation-notifications.js";
import {
  createReservationSchema,
  cancelReservationSchema,
  reservationQuerySchema,
  type CreateReservationInput,
  type ReservationQuery,
  type ReservationView,
} from "./reservation-contract.js";

export type ReservationActor = {
  id: string;
  email: string;
  role: string;
  active: boolean;
  name?: string;
};
export class RoomBookingError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
function assertRoomBooker(actor: ReservationActor) {
  if (
    !actor.id ||
    !canAuthenticate(actor) ||
    !["normal-student", "advising-student", "advisor"].includes(actor.role)
  )
    throw new RoomBookingError(403, "Active student or advisor access required.");
}
type StoredReservation = InferSchemaType<typeof RoomReservation.schema> & {
  _id: { toString(): string };
};
export function reservationView(record: StoredReservation, now: Date): ReservationView {
  return {
    id: record._id.toString(),
    roomId: record.roomId,
    roomCode: record.roomCode ?? null,
    building: record.building ?? null,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    purpose: record.purpose ?? null,
    attendance: record.attendance ?? null,
    status:
      record.status === "cancelled"
        ? "cancelled"
        : record.endsAt <= now
          ? "completed"
          : "confirmed",
    createdAt: record.createdAt?.toISOString() ?? null,
    cancelledAt: record.cancelledAt?.toISOString() ?? null,
    cancelledBy: record.cancelledBy ?? null,
    cancellationReason: record.cancellationReason ?? null,
    timezone: "Africa/Cairo",
  };
}
export type ReservationRuntime = {
  now?: () => Date;
  // Additional transaction participants; durable notifications always run before these hooks.
  onCreated?: (reservation: ReservationView, session: ClientSession) => Promise<void>;
  onCancelled?: (reservation: ReservationView, session: ClientSession) => Promise<void>;
};
/** Shared transaction-time checks for instant rooms, hall submission and approval. */
export async function validateRoomBooking(
  actor: ReservationActor,
  parsed: CreateReservationInput,
  session: ClientSession,
  now: Date,
  allowHall = false,
  excludeRequestId?: string,
) {
  assertRoomBooker(actor);
  const startsAt = new Date(parsed.startsAt),
    endsAt = new Date(parsed.endsAt);
  const policy = await roomService.getPolicy(session);
  const start = cairoLocalParts(startsAt),
    end = cairoLocalParts(endsAt);
  const duration = (endsAt.getTime() - startsAt.getTime()) / 60000;
  const latest = new Date(`${cairoLocalParts(now).date}T12:00:00Z`);
  latest.setUTCDate(latest.getUTCDate() + policy.advanceDays);
  if (startsAt <= now) throw new RoomBookingError(400, "Choose a future booking time.");
  if (start.date !== end.date)
    throw new RoomBookingError(400, "Bookings must start and end on the same Cairo date.");
  if (start.date > latest.toISOString().slice(0, 10))
    throw new RoomBookingError(
      400,
      `Book no more than ${policy.advanceDays} Cairo calendar days ahead.`,
    );
  if (
    duration > policy.maxDurationMinutes ||
    duration % policy.incrementMinutes !== 0 ||
    start.minute % policy.incrementMinutes !== 0 ||
    end.minute % policy.incrementMinutes !== 0 ||
    startsAt.getUTCSeconds() !== 0 ||
    endsAt.getUTCSeconds() !== 0 ||
    startsAt.getUTCMilliseconds() !== 0 ||
    endsAt.getUTCMilliseconds() !== 0
  )
    throw new RoomBookingError(
      400,
      `Use ${policy.incrementMinutes}-minute boundaries and a duration up to ${policy.maxDurationMinutes} minutes.`,
    );
  const room = await Room.findById(parsed.roomId.toLowerCase()).session(session).lean();
  if (!room) throw new RoomBookingError(404, "Room not found.");
  if (room.locationType === "lecture-hall" && !allowHall)
    throw new RoomBookingError(403, "Lecture halls require a hall request and staff approval.");
  // Hall-request orchestration claims the active advisor or club-head assignment
  // in this transaction before invoking booking validation.
  if (allowHall && room.locationType !== "lecture-hall")
    throw new RoomBookingError(403, "Hall requests must select a lecture hall.");
  if (!room.active || !room.bookable || !room.reviewedAt || room.capacity < parsed.attendance)
    throw new RoomBookingError(
      409,
      "This room is unavailable or cannot accommodate the requested attendance. Refresh availability.",
    );
  const day = cairoDay(start.date);
  const open = reservationOpeningHours(room)
    .filter((hours) => hours.day === day.day)
    .flatMap((hours) => day.wallRanges(hours.startTime, hours.endTime));
  const teaching = await getPublishedRoomOccupancy(start.date, room.aliasKeys, session);
  const window = {
    roomId: room._id.toString(),
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt },
  };
  const reservations = await RoomReservation.find({ ...window, status: "confirmed" })
    .session(session)
    .lean();
  const blocks = await RoomBlock.find({ ...window, active: true })
    .session(session)
    .lean();
  const free = freeRoomIntervals(open, [...teaching, ...reservations, ...blocks], duration);
  if (!free.some((range) => range.startsAt <= startsAt && range.endsAt >= endsAt))
    throw new RoomBookingError(
      409,
      "This time is no longer available. Refresh availability and choose another interval.",
    );
  const personalOverlap = await RoomReservation.exists({
    organizerId: actor.id,
    status: "confirmed",
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt },
  }).session(session);
  if (personalOverlap)
    throw new RoomBookingError(409, "You already have a room reservation at this time.");
  const upcoming = await RoomReservation.countDocuments({
    organizerId: actor.id,
    status: "confirmed",
    endsAt: { $gt: now },
  }).session(session);
  const pending = await HallRequest.countDocuments({
    organizerId: actor.id,
    status: "pending",
    startsAt: { $gt: now },
    ...(excludeRequestId ? { _id: { $ne: excludeRequestId } } : {}),
  }).session(session);
  if (upcoming + pending >= policy.maxUpcomingBookings)
    throw new RoomBookingError(
      409,
      `You may hold at most ${policy.maxUpcomingBookings} upcoming or ongoing reservations, including future pending hall requests.`,
    );
  return room;
}
export function createRoomReservationService(runtime: ReservationRuntime = {}) {
  const clock = () => runtime.now?.() ?? new Date();
  return {
    async createReservation(actor: ReservationActor, input: CreateReservationInput) {
      assertRoomBooker(actor);
      const parsed = createReservationSchema.parse(input);
      const startsAt = new Date(parsed.startsAt),
        endsAt = new Date(parsed.endsAt);
      const requestKey = parsed.requestKey.toLowerCase();
      const canonical = {
        roomId: parsed.roomId.toLowerCase(),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        purpose: parsed.purpose,
        attendance: parsed.attendance,
      };
      const requestHash = createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
      await RoomReservation.init();
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const replay = await RoomReservation.findOne({ organizerId: actor.id, requestKey })
          .session(session)
          .lean();
        if (replay) {
          if (replay.requestHash !== requestHash)
            throw new RoomBookingError(
              409,
              "This request key was already used for a different booking.",
            );
          return { reservation: reservationView(replay, now), created: false };
        }
        const room = await validateRoomBooking(actor, parsed, session, now);
        const [created] = await RoomReservation.create(
          [
            {
              ...canonical,
              startsAt,
              endsAt,
              organizerId: actor.id,
              organizerName: actor.name?.trim() || null,
              organizerEmail: actor.email,
              requestKey,
              requestHash,
              roomCode: room.code,
              building: room.building,
              status: "confirmed",
            },
          ],
          { session },
        );
        const reservation = reservationView(created!.toObject(), now);
        await notifyRoomReservation("created", reservation, actor.id, now, session);
        await runtime.onCreated?.(reservation, session);
        return { reservation, created: true };
      });
    },
    async listOwn(actor: ReservationActor, input: ReservationQuery) {
      assertRoomBooker(actor);
      const query = reservationQuerySchema.parse(input);
      const now = clock();
      const scope =
        query.view === "upcoming"
          ? { status: "confirmed" as const, endsAt: { $gt: now } }
          : query.view === "history"
            ? { $or: [{ status: "cancelled" as const }, { endsAt: { $lte: now } }] }
            : {};
      const filter = {
        organizerId: actor.id,
        ...(query.reservationId ? { _id: query.reservationId } : {}),
        $and: [
          scope,
          {
            ...(query.dateFrom ? { endsAt: { $gt: cairoDay(query.dateFrom).startsAt } } : {}),
            ...(query.dateTo ? { startsAt: { $lt: cairoDay(query.dateTo).endsAt } } : {}),
          },
        ],
      };
      const [records, total] = await Promise.all([
        RoomReservation.find(filter)
          .sort({ startsAt: query.view === "upcoming" ? 1 : -1, _id: 1 })
          .skip(query.offset)
          .limit(query.limit)
          .lean(),
        RoomReservation.countDocuments(filter),
      ]);
      return {
        items: records.map((record) => reservationView(record, now)),
        total,
        limit: query.limit,
        offset: query.offset,
      };
    },
    async cancelOwn(actor: ReservationActor, id: string, reason?: string) {
      assertRoomBooker(actor);
      const cancellation = cancelReservationSchema.parse(reason === undefined ? {} : { reason });
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const record = await RoomReservation.findOne({ _id: id, organizerId: actor.id })
          .session(session)
          .lean();
        if (!record) throw new RoomBookingError(404, "Reservation not found.");
        if (record.status === "cancelled") return reservationView(record, now);
        if (record.startsAt <= now)
          throw new RoomBookingError(409, "Only future reservations can be cancelled.");
        const cancelled = await RoomReservation.findOneAndUpdate(
          { _id: id, organizerId: actor.id, status: "confirmed", startsAt: { $gt: now } },
          {
            $set: {
              status: "cancelled",
              cancelledAt: now,
              cancelledBy: actor.id,
              cancelledByName: actor.name?.trim() || null,
              cancelledByEmail: actor.email,
              cancelledByRole: actor.role,
              cancellationReason: cancellation.reason ?? null,
            },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!cancelled)
          throw new RoomBookingError(409, "Reservation changed. Reload it and retry.");
        const result = reservationView(cancelled, now);
        await notifyRoomReservation("cancelled", result, record.organizerId, now, session);
        await runtime.onCancelled?.(result, session);
        return result;
      });
    },
  };
}
export const roomReservationService = createRoomReservationService();
