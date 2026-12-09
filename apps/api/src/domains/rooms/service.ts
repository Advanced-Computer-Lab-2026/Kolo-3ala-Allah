import type { InferSchemaType } from "mongoose";
import type { ClientSession } from "mongoose";
import { assertRoomChangePreservesReservations } from "./timetable-protection.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { listTeachingRoomLabels } from "../offerings/room-labels.js";
import {
  reservationPermissionSchema,
  createRoomSchema,
  updateRoomSchema,
  updateBookingPolicySchema,
  type CreateRoomInput,
  type UpdateRoomInput,
  type RoomView,
  type RoomQuery,
  type RoomDiscoveryQuery,
  type UpdateBookingPolicyInput,
  type BookingPolicyView,
} from "./contract.js";
import { Room, RoomBookingPolicy } from "./model.js";

export class RoomConflictError extends Error {}
export class InvalidRoomError extends Error {}
export const normalizeRoomLabel = (value: string) => value.trim().toLowerCase();
export const defaultBookingPolicy = Object.freeze({
  incrementMinutes: 30,
  maxDurationMinutes: 120,
  advanceDays: 14,
  maxUpcomingBookings: 3,
});
const stale = () => new RoomConflictError("This record changed. Reload it and try again.");
function uniqueLabels(labels: readonly string[]) {
  const unique = new Map<string, string>();
  for (const label of labels) {
    const trimmed = label.trim();
    if (trimmed && !unique.has(normalizeRoomLabel(trimmed)))
      unique.set(normalizeRoomLabel(trimmed), trimmed);
  }
  return [...unique.values()];
}
type StoredRoom = InferSchemaType<typeof Room.schema> & { _id: { toString(): string } };
function roomView(room: StoredRoom): RoomView {
  return {
    reservationMode: room.reservationMode ?? null,
    reservationHours: (room.reservationHours ?? []).map(({ day, startTime, endTime }) => ({
      day,
      startTime,
      endTime,
    })),
    id: room._id.toString(),
    code: room.code,
    locationType: room.locationType ?? "room",
    building: room.building,
    capacity: room.capacity,
    facilities: room.facilities,
    aliases: room.aliases,
    openingHours: room.openingHours.map(({ day, startTime, endTime }) => ({
      day,
      startTime,
      endTime,
    })),
    active: room.active,
    bookable: room.bookable,
    revision: room.revision,
    reviewedAt: room.reviewedAt?.toISOString() ?? null,
    reviewedBy: room.reviewedBy ?? null,
    createdAt: room.createdAt.toISOString(),
    updatedAt: room.updatedAt.toISOString(),
    timezone: "Africa/Cairo",
  };
}
function roomFields(input: CreateRoomInput) {
  const aliases = uniqueLabels([input.code, ...input.aliases]);
  return {
    ...input,
    facilities: uniqueLabels(input.facilities),
    aliases,
    aliasKeys: aliases.map(normalizeRoomLabel),
  };
}
async function translateDuplicate<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      throw new RoomConflictError(
        "A room code or teaching-room alias is already claimed, including by an archived room.",
      );
    throw error;
  }
}

export function createRoomService(runtime: { now?: () => Date } = {}) {
  return {
    async listRooms(query: RoomQuery) {
      const text = query.q?.trim();
      const match = text ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
      const filter = {
        ...(query.status === "all" ? {} : { active: query.status === "active" }),
        ...(match ? { $or: [{ code: match }, { building: match }, { aliases: match }] } : {}),
      };
      const [items, total] = await Promise.all([
        Room.find(filter).sort({ code: 1, _id: 1 }).skip(query.offset).limit(query.limit).lean(),
        Room.countDocuments(filter),
      ]);
      return { items: items.map(roomView), total, limit: query.limit, offset: query.offset };
    },
    async getRoom(id: string) {
      const room = await Room.findById(id).lean();
      return room ? roomView(room) : null;
    },
    async discoverRooms(query: RoomDiscoveryQuery) {
      const [labels, claimed] = await Promise.all([
        listTeachingRoomLabels(),
        Room.distinct("aliasKeys"),
      ]);
      const mapped = new Set(claimed);
      const grouped = new Map<string, string[]>();
      for (const label of [...labels].sort()) {
        const key = normalizeRoomLabel(label);
        if (!key || mapped.has(key)) continue;
        if (query.q?.trim() && !key.includes(normalizeRoomLabel(query.q))) continue;
        const aliases = grouped.get(key) ?? [];
        if (!aliases.includes(label.trim())) aliases.push(label.trim());
        grouped.set(key, aliases);
      }
      const candidates = [...grouped]
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([, aliases]) => ({ label: aliases[0]!, aliases }));
      return {
        items: candidates.slice(query.offset, query.offset + query.limit),
        total: candidates.length,
        limit: query.limit,
        offset: query.offset,
      };
    },
    async createRoom(input: CreateRoomInput) {
      const parsed = createRoomSchema.parse(input);
      await Room.init();
      return translateDuplicate(() =>
        withCourseCatalogueMutation(async (session) => {
          const [created] = await Room.create(
            [{ ...roomFields(parsed), bookable: false, reviewedAt: null, reviewedBy: null }],
            { session },
          );
          return roomView(created!.toObject());
        }),
      );
    },
    async updateRoom(id: string, input: UpdateRoomInput) {
      const { revision, ...changes } = updateRoomSchema.parse(input);
      await Room.init();
      return translateDuplicate(() =>
        withCourseCatalogueMutation(async (session) => {
          const current = await Room.findById(id).session(session).lean();
          if (!current) return null;
          if (current.revision !== revision) throw stale();
          const merged = createRoomSchema.parse({
            code: current.code,
            building: current.building,
            capacity: current.capacity,
            facilities: current.facilities,
            aliases: current.aliases,
            openingHours: current.openingHours.map(({ day, startTime, endTime }) => ({
              day,
              startTime,
              endTime,
            })),
            active: current.active,
            ...changes,
          });
          const candidate = roomFields(merged);
          await assertRoomChangePreservesReservations(
            current,
            candidate,
            session,
            runtime.now?.() ?? new Date(),
          );
          const updated = await Room.findOneAndUpdate(
            { _id: id, revision },
            {
              $set: {
                ...candidate,
                reservationMode: "closed",
                reservationHours: [],
                bookable: false,
                reviewedAt: null,
                reviewedBy: null,
              },
              $inc: { revision: 1 },
            },
            { session, returnDocument: "after", runValidators: true },
          ).lean();
          if (!updated) throw stale();
          return roomView(updated);
        }),
      );
    },
    async setReservationPermissions(
      id: string,
      input: import("zod").z.infer<typeof reservationPermissionSchema>,
      actorId: string,
    ) {
      const parsed = reservationPermissionSchema.parse(input);
      return withCourseCatalogueMutation(async (session) => {
        const current = await Room.findById(id).session(session).lean();
        if (!current) return null;
        if (current.revision !== parsed.revision) throw stale();
        let permissionOpeningHours = current.openingHours.map(({ day, startTime, endTime }) => ({
          day,
          startTime,
          endTime,
        }));
        if (parsed.scheduleDerived && parsed.mode !== "closed") {
          const { roomAvailabilityService } = await import("./availability-service.js");
          const preview = await roomAvailabilityService.inspectWeeklyAvailability(
            id,
            runtime.now?.() ?? new Date(),
            session,
          );
          if (!preview) return null;
          if (
            parsed.mode === "selected-weekly" &&
            parsed.hours.some(
              (hour) =>
                !preview.intervals.some(
                  (free) =>
                    free.day === hour.day &&
                    free.startTime <= hour.startTime &&
                    free.endTime >= hour.endTime,
                ),
            )
          )
            throw new InvalidRoomError(
              "Selected periods must fit the calculated free times. Reload availability.",
            );
          const openingHours = Array.from({ length: 7 }, (_, day) => ({
            day,
            startTime: "08:00",
            endTime: "18:00",
          }));
          await assertRoomChangePreservesReservations(
            current,
            { ...current, openingHours },
            session,
            runtime.now?.() ?? new Date(),
          );
          await Room.updateOne({ _id: id }, { $set: { openingHours } }, { session });
          permissionOpeningHours = openingHours;
        }
        if (
          parsed.mode !== "closed" &&
          (!current.active ||
            !permissionOpeningHours.length ||
            !current.building.trim() ||
            current.capacity < 1)
        )
          throw new InvalidRoomError(
            "Complete the active location's metadata and physical opening hours first.",
          );
        if (
          parsed.hours.some(
            (hour) =>
              !permissionOpeningHours.some(
                (open) =>
                  open.day === hour.day &&
                  open.startTime <= hour.startTime &&
                  open.endTime >= hour.endTime,
              ),
          )
        )
          throw new InvalidRoomError("Weekly reservation hours must fit physical opening hours.");
        const updated = await Room.findOneAndUpdate(
          { _id: id, revision: parsed.revision },
          {
            $set: {
              reservationMode: parsed.mode,
              reservationHours: parsed.hours,
              bookable: parsed.mode !== "closed",
              reviewedAt: new Date(),
              reviewedBy: actorId,
            },
            $inc: { revision: 1 },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!updated) throw stale();
        return roomView(updated);
      });
    },
    async reviewRoom(id: string, revision: number, actorId: string) {
      return withCourseCatalogueMutation(async (session) => {
        const current = await Room.findById(id).session(session).lean();
        if (!current) return null;
        if (current.revision !== revision) throw stale();
        if (current.locationType === "lecture-hall")
          throw new InvalidRoomError(
            "Lecture halls cannot be enabled through instant room-booking review.",
          );
        if (!current.active || current.openingHours.length === 0)
          throw new InvalidRoomError(
            "An active room with verified opening hours is required before enabling booking.",
          );
        const reviewed = await Room.findOneAndUpdate(
          { _id: id, revision },
          {
            $set: {
              reservationMode: "all-free",
              reservationHours: [],
              reviewedAt: new Date(),
              reviewedBy: actorId,
              bookable: true,
            },
            $inc: { revision: 1 },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!reviewed) throw stale();
        return roomView(reviewed);
      });
    },
    async getPolicy(session: ClientSession | null = null): Promise<BookingPolicyView> {
      const policy = await RoomBookingPolicy.findById("default").session(session).lean();
      return policy
        ? {
            incrementMinutes: policy.incrementMinutes,
            maxDurationMinutes: policy.maxDurationMinutes,
            advanceDays: policy.advanceDays,
            maxUpcomingBookings: policy.maxUpcomingBookings,
            revision: policy.revision,
            updatedAt: policy.updatedAt.toISOString(),
            updatedBy: policy.updatedBy,
          }
        : { ...defaultBookingPolicy, revision: 0, updatedAt: null, updatedBy: null };
    },
    async updatePolicy(
      input: UpdateBookingPolicyInput,
      actorId: string,
    ): Promise<BookingPolicyView> {
      const { revision, ...fields } = updateBookingPolicySchema.parse(input);
      return withCourseCatalogueMutation(async (session) => {
        const current = await RoomBookingPolicy.findById("default").session(session).lean();
        if ((current?.revision ?? 0) !== revision) throw stale();
        const updatedAt = new Date();
        if (!current) {
          await RoomBookingPolicy.create(
            [{ _id: "default", ...fields, revision: 1, updatedAt, updatedBy: actorId }],
            { session },
          );
        } else {
          const updated = await RoomBookingPolicy.updateOne(
            { _id: "default", revision },
            {
              $set: { ...fields, updatedAt, updatedBy: actorId },
              $inc: { revision: 1 },
            },
            { session, runValidators: true },
          );
          if (updated.modifiedCount !== 1) throw stale();
        }
        return {
          ...fields,
          revision: revision + 1,
          updatedAt: updatedAt.toISOString(),
          updatedBy: actorId,
        };
      });
    },
  };
}
export const roomService = createRoomService();
