import type { ClientSession } from "mongoose";
import { reservationOpeningHours } from "./reservation-hours.js";
import { freeRoomIntervals } from "./intervals.js";
import { getPublishedRoomOccupancy } from "../offerings/room-occupancy.js";
import { cairoDay, type TimeRange } from "../../infrastructure/cairo-time.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { roomService, normalizeRoomLabel, InvalidRoomError } from "./service.js";
import { deriveWeeklyFreeTime, type WeeklyInterval } from "./weekly-availability.js";
import {
  roomAvailabilityQuerySchema,
  type RoomAvailabilityQuery,
  type RoomAvailabilityView,
} from "./availability-contract.js";

export { freeRoomIntervals } from "./intervals.js";

export function createRoomAvailabilityService() {
  return {
    async inspectAvailability(id: string, date: string) {
      const room = await Room.findById(id).lean();
      if (!room) return null;
      const day = cairoDay(date);
      const window = { roomId: id, startsAt: { $lt: day.endsAt }, endsAt: { $gt: day.startsAt } };
      const [teaching, reservations, blocks] = await Promise.all([
        getPublishedRoomOccupancy(date, room.aliasKeys),
        RoomReservation.find({ ...window, status: "confirmed" }).lean(),
        RoomBlock.find({ ...window, active: true }).lean(),
      ]);
      const open = room.active
        ? room.openingHours
            .filter((hours) => hours.day === day.day)
            .flatMap((hours) => day.wallRanges(hours.startTime, hours.endTime))
        : [];
      return {
        date,
        timezone: "Africa/Cairo" as const,
        intervals: freeRoomIntervals(open, [...teaching, ...reservations, ...blocks], 0).map(
          (range) => ({
            startsAt: range.startsAt.toISOString(),
            endsAt: range.endsAt.toISOString(),
          }),
        ),
      };
    },
    async inspectWeeklyAvailability(
      id: string,
      now = new Date(),
      session: ClientSession | null = null,
    ) {
      const room = await Room.findById(id).session(session).lean();
      if (!room) return null;
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now);
      const anchor = new Date(`${today}T12:00:00Z`);
      const policy = await roomService.getPolicy(session);
      const dates = Array.from({ length: Math.max(7, policy.advanceDays + 1) }, (_, index) => {
        const date = new Date(anchor);
        date.setUTCDate(date.getUTCDate() + index);
        return date.toISOString().slice(0, 10);
      });
      const occurrences = [];
      for (const date of dates) {
        occurrences.push({
          date,
          day: cairoDay(date).day,
          ranges: await getPublishedRoomOccupancy(date, room.aliasKeys, session),
        });
      }
      const occupied: WeeklyInterval[] = occurrences.flatMap(({ day, ranges }) =>
        ranges.map((range) => {
          const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Africa/Cairo",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          });
          return {
            day,
            startTime: parts.format(range.startsAt),
            endTime: parts.format(range.endsAt),
          };
        }),
      );
      return {
        timezone: "Africa/Cairo" as const,
        window: { startTime: "08:00", endTime: "18:00" },
        intervals: room.active ? deriveWeeklyFreeTime(occupied) : [],
      };
    },
    async findAvailability(
      input: RoomAvailabilityQuery,
      locationType: "room" | "lecture-hall" = "room",
    ): Promise<RoomAvailabilityView> {
      const query = roomAvailabilityQuerySchema.parse(input);
      const policy = await roomService.getPolicy();
      if (
        query.durationMinutes > policy.maxDurationMinutes ||
        query.durationMinutes % policy.incrementMinutes !== 0
      )
        throw new InvalidRoomError(
          `Choose a duration in ${policy.incrementMinutes}-minute increments, up to ${policy.maxDurationMinutes} minutes.`,
        );
      const day = cairoDay(query.date);
      const required = (
        typeof query.facilities === "string" ? [query.facilities] : query.facilities
      ).map(normalizeRoomLabel);
      const rooms = (
        await Room.find({
          active: true,
          locationType: locationType === "lecture-hall" ? "lecture-hall" : { $ne: "lecture-hall" },
          bookable: true,
          reviewedAt: { $ne: null },
          capacity: { $gte: query.attendance },
        })
          .select(
            "code building capacity facilities aliasKeys openingHours reservationMode reservationHours",
          )
          .sort({ code: 1, _id: 1 })
          .lean()
      ).filter((room) =>
        required.every((facility) =>
          room.facilities.some((value) => normalizeRoomLabel(value) === facility),
        ),
      );
      const ids = rooms.map((room) => room._id.toString());
      const window = {
        roomId: { $in: ids },
        startsAt: { $lt: day.endsAt },
        endsAt: { $gt: day.startsAt },
      };
      const [teaching, reservations, blocks] =
        ids.length === 0
          ? [[], [], []]
          : await Promise.all([
              getPublishedRoomOccupancy(
                query.date,
                rooms.flatMap((room) => room.aliasKeys),
              ),
              RoomReservation.find({ ...window, status: "confirmed" })
                .select("roomId startsAt endsAt")
                .lean(),
              RoomBlock.find({ ...window, active: true })
                .select("roomId startsAt endsAt")
                .lean(),
            ]);
      const occupiedByRoom = new Map<string, TimeRange[]>();
      const byLabel = new Map(
        rooms.flatMap((room) => room.aliasKeys.map((key) => [key, room._id.toString()] as const)),
      );
      const add = (id: string, range: TimeRange) =>
        occupiedByRoom.set(id, [...(occupiedByRoom.get(id) ?? []), range]);
      for (const range of teaching) {
        const id = byLabel.get(normalizeRoomLabel(range.roomLabel));
        if (id) add(id, range);
      }
      for (const range of [...reservations, ...blocks]) add(range.roomId, range);
      const items = rooms.flatMap((room) => {
        const id = room._id.toString();
        const open = reservationOpeningHours(room)
          .filter((hours) => hours.day === day.day)
          .flatMap((hours) => day.wallRanges(hours.startTime, hours.endTime));
        const intervals = freeRoomIntervals(
          open,
          occupiedByRoom.get(id) ?? [],
          query.durationMinutes,
        ).map((range) => ({
          startsAt: range.startsAt.toISOString(),
          endsAt: range.endsAt.toISOString(),
        }));
        return intervals.length
          ? [
              {
                id,
                code: room.code,
                building: room.building,
                capacity: room.capacity,
                facilities: room.facilities,
                intervals,
              },
            ]
          : [];
      });
      // Read-only advisory search: booking must revalidate these records transactionally.
      return {
        date: query.date,
        timezone: "Africa/Cairo",
        durationMinutes: query.durationMinutes,
        items: items.slice(query.offset, query.offset + query.limit),
        total: items.length,
        limit: query.limit,
        offset: query.offset,
      };
    },
  };
}
export const roomAvailabilityService = createRoomAvailabilityService();
