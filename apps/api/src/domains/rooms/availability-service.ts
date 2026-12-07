import { getPublishedRoomOccupancy } from "../offerings/room-occupancy.js";
import { cairoDay, type TimeRange } from "../../infrastructure/cairo-time.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { roomService, normalizeRoomLabel, InvalidRoomError } from "./service.js";
import {
  roomAvailabilityQuerySchema,
  type RoomAvailabilityQuery,
  type RoomAvailabilityView,
} from "./availability-contract.js";

/** Half-open interval subtraction; overlapping blocks are handled together. */
export function freeRoomIntervals(
  open: readonly TimeRange[],
  occupied: readonly TimeRange[],
  durationMinutes: number,
): TimeRange[] {
  const merge = (ranges: readonly TimeRange[]) => {
    const result: TimeRange[] = [];
    for (const range of [...ranges].sort(
      (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
    )) {
      const previous = result.at(-1);
      if (previous && range.startsAt <= previous.endsAt)
        previous.endsAt = new Date(Math.max(previous.endsAt.getTime(), range.endsAt.getTime()));
      else result.push({ startsAt: new Date(range.startsAt), endsAt: new Date(range.endsAt) });
    }
    return result;
  };
  const blocked = merge(occupied);
  const free: TimeRange[] = [];
  for (const opening of merge(open)) {
    let start = opening.startsAt.getTime();
    const end = opening.endsAt.getTime();
    for (const block of blocked) {
      if (block.endsAt.getTime() <= start) continue;
      if (block.startsAt.getTime() >= end) break;
      if (block.startsAt.getTime() > start)
        free.push({ startsAt: new Date(start), endsAt: new Date(block.startsAt) });
      start = Math.max(start, block.endsAt.getTime());
      if (start >= end) break;
    }
    if (start < end) free.push({ startsAt: new Date(start), endsAt: new Date(end) });
  }
  return free.filter(
    (range) => range.endsAt.getTime() - range.startsAt.getTime() >= durationMinutes * 60000,
  );
}

export function createRoomAvailabilityService() {
  return {
    async findAvailability(input: RoomAvailabilityQuery): Promise<RoomAvailabilityView> {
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
          bookable: true,
          reviewedAt: { $ne: null },
          capacity: { $gte: query.attendance },
        })
          .select("code building capacity facilities aliasKeys openingHours")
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
        const open = room.openingHours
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
