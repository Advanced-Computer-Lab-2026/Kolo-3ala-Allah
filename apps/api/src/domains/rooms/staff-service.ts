import type { InferSchemaType } from "mongoose";
import { createHash } from "node:crypto";
import { canAuthenticate } from "../accounts/policy.js";
import { getAccountIdentity } from "../accounts/identity-service.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { cairoDay } from "../../infrastructure/cairo-time.js";
import { Room } from "./model.js";
import { RoomReservation, RoomBlock } from "./occupancy-model.js";
import { reservationView, RoomBookingError, type ReservationActor } from "./reservation-service.js";
import { reservationConflictView, RoomReservationConflictError } from "./timetable-protection.js";
import { notifyRoomReservation } from "./reservation-notifications.js";
import {
  staffReservationQuerySchema,
  staffBlockQuerySchema,
  staffReasonSchema,
  createRoomBlockSchema,
  type StaffReservationQuery,
  type StaffBlockQuery,
  type StaffReservationView,
  type RoomBlockView,
  type CreateRoomBlockInput,
} from "./staff-contract.js";

function assertStaff(actor: ReservationActor) {
  if (
    !actor.id ||
    !canAuthenticate(actor) ||
    !["administrator", "coordinator"].includes(actor.role)
  )
    throw new RoomBookingError(403, "Active administrator or coordinator access required.");
}
type Booking = InferSchemaType<typeof RoomReservation.schema> & { _id: { toString(): string } };
type Block = InferSchemaType<typeof RoomBlock.schema> & { _id: { toString(): string } };
async function staffView(record: Booking, now: Date): Promise<StaffReservationView> {
  const identity =
    record.organizerId && (!record.organizerName || !record.organizerEmail)
      ? await getAccountIdentity(record.organizerId)
      : null;
  return {
    ...reservationView(record, now),
    organizer: record.organizerId
      ? {
          id: record.organizerId,
          fullName: record.organizerName ?? identity?.fullName ?? null,
          email: record.organizerEmail ?? identity?.email ?? null,
        }
      : null,
    cancelledByName: record.cancelledByName ?? null,
    cancelledByEmail: record.cancelledByEmail ?? null,
    cancelledByRole: record.cancelledByRole ?? null,
  };
}
function blockView(record: Block, now: Date): RoomBlockView {
  return {
    cancelledReservationCount: record.cancelledReservationCount ?? 0,
    id: record._id.toString(),
    roomId: record.roomId,
    roomCode: record.roomCode ?? null,
    building: record.building ?? null,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    active: record.active,
    status: !record.active
      ? "removed"
      : record.endsAt <= now
        ? "completed"
        : record.startsAt <= now
          ? "ongoing"
          : "upcoming",
    reason: record.reason ?? null,
    createdAt: record.createdAt?.toISOString() ?? null,
    createdBy: record.createdBy ?? null,
    createdByName: record.createdByName ?? null,
    createdByEmail: record.createdByEmail ?? null,
    createdByRole: record.createdByRole ?? null,
    removedAt: record.removedAt?.toISOString() ?? null,
    removedBy: record.removedBy ?? null,
    removedByName: record.removedByName ?? null,
    removedByEmail: record.removedByEmail ?? null,
    removedByRole: record.removedByRole ?? null,
    removalReason: record.removalReason ?? null,
    timezone: "Africa/Cairo",
  };
}
function dateFilter(query: { dateFrom?: string | undefined; dateTo?: string | undefined }) {
  return {
    ...(query.dateFrom ? { endsAt: { $gt: cairoDay(query.dateFrom).startsAt } } : {}),
    ...(query.dateTo ? { startsAt: { $lt: cairoDay(query.dateTo).endsAt } } : {}),
  };
}
export function createRoomStaffService(runtime: { now?: () => Date } = {}) {
  const clock = () => runtime.now?.() ?? new Date();
  return {
    async listReservations(actor: ReservationActor, input: StaffReservationQuery) {
      assertStaff(actor);
      const query = staffReservationQuerySchema.parse(input),
        now = clock();
      const conditions: Record<string, unknown>[] = [dateFilter(query)];
      if (query.reservationId) conditions.push({ _id: query.reservationId.toLowerCase() });
      if (query.roomId) conditions.push({ roomId: query.roomId.toLowerCase() });
      if (query.organizerId) conditions.push({ organizerId: query.organizerId });
      if (query.status === "upcoming")
        conditions.push({ status: "confirmed", startsAt: { $gt: now } });
      if (query.status === "ongoing")
        conditions.push({ status: "confirmed", startsAt: { $lte: now }, endsAt: { $gt: now } });
      if (query.status === "completed")
        conditions.push({ status: "confirmed", endsAt: { $lte: now } });
      if (query.status === "cancelled") conditions.push({ status: "cancelled" });
      const filter = { $and: conditions };
      const [records, total] = await Promise.all([
        RoomReservation.find(filter)
          .sort({ startsAt: 1, _id: 1 })
          .skip(query.offset)
          .limit(query.limit)
          .lean(),
        RoomReservation.countDocuments(filter),
      ]);
      return {
        items: await Promise.all(records.map((record) => staffView(record, now))),
        total,
        limit: query.limit,
        offset: query.offset,
      };
    },
    async cancelReservation(actor: ReservationActor, id: string, reason: string) {
      assertStaff(actor);
      const parsed = staffReasonSchema.parse({ reason });
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const record = await RoomReservation.findById(id).session(session).lean();
        if (!record) throw new RoomBookingError(404, "Reservation not found.");
        if (record.status === "cancelled") return staffView(record, now);
        if (record.startsAt <= now)
          throw new RoomBookingError(409, "Only future reservations can be cancelled.");
        const cancelled = await RoomReservation.findOneAndUpdate(
          { _id: id, status: "confirmed", startsAt: { $gt: now } },
          {
            $set: {
              status: "cancelled",
              cancelledAt: now,
              cancelledBy: actor.id,
              cancellationReason: parsed.reason,
              cancelledByName: actor.name?.trim() || null,
              cancelledByEmail: actor.email,
              cancelledByRole: actor.role,
            },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!cancelled)
          throw new RoomBookingError(409, "Reservation changed. Reload it and retry.");
        await notifyRoomReservation(
          "cancelled",
          reservationView(cancelled, now),
          record.organizerId,
          now,
          session,
        );
        return staffView(cancelled, now);
      });
    },
    async listBlocks(actor: ReservationActor, input: StaffBlockQuery) {
      assertStaff(actor);
      const query = staffBlockQuerySchema.parse(input),
        now = clock();
      const conditions: Record<string, unknown>[] = [dateFilter(query)];
      if (query.roomId) conditions.push({ roomId: query.roomId.toLowerCase() });
      if (query.view === "upcoming") conditions.push({ active: true, endsAt: { $gt: now } });
      if (query.view === "history")
        conditions.push({ $or: [{ active: false }, { endsAt: { $lte: now } }] });
      const filter = { $and: conditions };
      const [records, total] = await Promise.all([
        RoomBlock.find(filter)
          .sort({ startsAt: 1, _id: 1 })
          .skip(query.offset)
          .limit(query.limit)
          .lean(),
        RoomBlock.countDocuments(filter),
      ]);
      return {
        items: records.map((record) => blockView(record, now)),
        total,
        limit: query.limit,
        offset: query.offset,
      };
    },
    async createBlock(actor: ReservationActor, input: CreateRoomBlockInput) {
      assertStaff(actor);
      const parsed = createRoomBlockSchema.parse(input);
      await RoomBlock.init();
      return withCourseCatalogueMutation(async (session) => {
        const now = clock(),
          startsAt = new Date(parsed.startsAt),
          endsAt = new Date(parsed.endsAt);
        const requestHash = createHash("sha256")
          .update(
            JSON.stringify({
              roomId: parsed.roomId.toLowerCase(),
              startsAt: startsAt.toISOString(),
              endsAt: endsAt.toISOString(),
              reason: parsed.reason,
            }),
          )
          .digest("hex");
        if (parsed.requestKey) {
          const replay = await RoomBlock.findOne({
            createdBy: actor.id,
            requestKey: parsed.requestKey,
          })
            .session(session)
            .lean();
          if (replay) {
            if (replay.requestHash !== requestHash)
              throw new RoomBookingError(
                409,
                "This request key was already used for a different closure.",
              );
            return blockView(replay, now);
          }
        }
        if (endsAt <= now)
          throw new RoomBookingError(400, "Choose a closure that ends in the future.");
        const room = await Room.findById(parsed.roomId).session(session).lean();
        if (!room) throw new RoomBookingError(404, "Room not found.");
        if (!room.active) throw new RoomBookingError(400, "Choose an active room.");
        const window = {
          roomId: room._id.toString(),
          startsAt: { $lt: endsAt },
          endsAt: { $gt: startsAt },
        };
        const bookings = await RoomReservation.find({
          ...window,
          status: "confirmed",
          endsAt: { $gt: new Date(Math.max(startsAt.getTime(), now.getTime())) },
        })
          .session(session)
          .lean();
        const ongoing = bookings.filter((booking) => booking.startsAt <= now);
        if (ongoing.length)
          throw new RoomReservationConflictError(
            ongoing.map((booking) => reservationConflictView(booking, room.code)),
          );
        if (await RoomBlock.exists({ ...window, active: true }).session(session))
          throw new RoomBookingError(
            409,
            "An active closure overlaps this interval. Remove it before replacing it.",
          );
        for (const booking of bookings) {
          const cancelled = await RoomReservation.findOneAndUpdate(
            { _id: booking._id, status: "confirmed", startsAt: { $gt: now } },
            {
              $set: {
                status: "cancelled",
                cancelledAt: now,
                cancelledBy: actor.id,
                cancelledByName: actor.name?.trim() || null,
                cancelledByEmail: actor.email,
                cancelledByRole: actor.role,
                cancellationReason: parsed.reason,
              },
            },
            { session, returnDocument: "after", runValidators: true },
          ).lean();
          if (!cancelled)
            throw new RoomBookingError(409, "Reservation changed. Reload and retry the closure.");
          await notifyRoomReservation(
            "cancelled",
            reservationView(cancelled, now),
            booking.organizerId,
            now,
            session,
          );
        }
        const [created] = await RoomBlock.create(
          [
            {
              roomId: room._id.toString(),
              ...(parsed.requestKey ? { requestKey: parsed.requestKey, requestHash } : {}),
              cancelledReservationCount: bookings.length,
              roomCode: room.code,
              building: room.building,
              startsAt,
              endsAt,
              reason: parsed.reason,
              active: true,
              createdBy: actor.id,
              createdByName: actor.name?.trim() || null,
              createdByEmail: actor.email,
              createdByRole: actor.role,
            },
          ],
          { session },
        );
        return blockView(created!.toObject(), now);
      });
    },
    async removeBlock(actor: ReservationActor, id: string, reason: string) {
      assertStaff(actor);
      const parsed = staffReasonSchema.parse({ reason });
      return withCourseCatalogueMutation(async (session) => {
        const now = clock(),
          record = await RoomBlock.findById(id).session(session).lean();
        if (!record) throw new RoomBookingError(404, "Closure not found.");
        if (!record.active) return blockView(record, now);
        const removed = await RoomBlock.findOneAndUpdate(
          { _id: id, active: true },
          {
            $set: {
              active: false,
              removedAt: now,
              removedBy: actor.id,
              removedByName: actor.name?.trim() || null,
              removedByEmail: actor.email,
              removedByRole: actor.role,
              removalReason: parsed.reason,
            },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!removed) throw new RoomBookingError(409, "Closure changed. Reload it and retry.");
        return blockView(removed, now);
      });
    },
  };
}
export const roomStaffService = createRoomStaffService();
