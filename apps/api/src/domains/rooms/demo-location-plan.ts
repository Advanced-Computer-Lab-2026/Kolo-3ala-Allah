import {
  cairoDay,
  cairoLocalParts,
  nextCalendarDate,
  type TimeRange,
} from "../../infrastructure/cairo-time.js";
import { cleanDemoRoomLabel } from "../../infrastructure/demo-room-labels.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import type { DemoLocationOffering } from "../offerings/demo-location-records.js";
import type { DemoHallInventory } from "./demo-hall-plan.js";

export type LocationInventory = DemoHallInventory & {
  _id: { toString(): string };
  revision: number;
  facilities: string[];
};
export type LocationTerm = {
  _id: { toString(): string };
  teachingStartsAt: Date;
  teachingEndsAt: Date;
};
type Occupancy = TimeRange & { roomId: string };
const key = (label: string) => label.trim().toLowerCase();
const overlaps = (a: TimeRange, b: TimeRange) => a.startsAt < b.endsAt && b.startsAt < a.endsAt;
// Cairo date timelines are immutable. Bound reuse across preview/apply and demo
// generation so repeated plans do not rebuild thousands of Intl minute readings.
const migrationDays = new Map<string, ReturnType<typeof cairoDay>>();
function migrationDay(date: string) {
  const existing = migrationDays.get(date);
  if (existing) {
    migrationDays.delete(date);
    migrationDays.set(date, existing);
    return existing;
  }
  const day = cairoDay(date);
  migrationDays.set(date, day);
  if (migrationDays.size > 256) migrationDays.delete(migrationDays.keys().next().value!);
  return day;
}

/** Offline only. Runtime room matching deliberately continues to use literal aliases. */
export function buildDemoLocationPlan(
  offerings: readonly DemoLocationOffering[],
  inventory: readonly LocationInventory[],
  terms: readonly LocationTerm[],
  reservations: readonly Occupancy[],
  blocks: readonly Occupancy[],
  reviewedRoomIds: readonly string[] = [],
) {
  const errors: string[] = [];
  const termById = new Map(terms.map((term) => [term._id.toString(), term]));
  const catalogueChanges = inventory.flatMap((room) => {
    if (
      [room.code, ...room.aliases, ...room.aliasKeys].every(
        (label) => cleanDemoRoomLabel(label) === label,
      )
    )
      return [];
    const code = cleanDemoRoomLabel(room.code);
    const aliases = [
      ...new Map(
        [code, ...room.aliases.map(cleanDemoRoomLabel)].map((label) => [key(label), label]),
      ).values(),
    ];
    if (
      code === room.code &&
      JSON.stringify(aliases) === JSON.stringify(room.aliases) &&
      JSON.stringify(aliases.map(key)) === JSON.stringify(room.aliasKeys)
    )
      return [];
    if (room.seedTag !== demoSeedTag && !reviewedRoomIds.includes(room._id.toString()))
      errors.push(`Catalogue ownership review required: ${room._id} (${room.code}).`);
    return [
      {
        roomId: room._id.toString(),
        revision: room.revision,
        before: { code: room.code, aliases: room.aliases },
        after: { code, aliases },
      },
    ];
  });
  const rooms = inventory.map((room) => {
    const change = catalogueChanges.find((candidate) => candidate.roomId === room._id.toString());
    return {
      ...room,
      code: change?.after.code ?? room.code,
      aliases: change?.after.aliases ?? room.aliases,
    };
  });
  const claims = new Map<string, string>();
  for (const room of rooms)
    for (const label of [room.code, ...room.aliases, ...room.aliasKeys.map(cleanDemoRoomLabel)]) {
      const existing = claims.get(key(label));
      if (existing && existing !== room._id.toString())
        errors.push(
          `Duplicate physical location claim: ${label}. Resolve catalogue ownership without deleting history.`,
        );
      claims.set(key(label), room._id.toString());
    }
  const physical = (label: string) =>
    claims.get(key(cleanDemoRoomLabel(label))) ?? `label:${key(cleanDemoRoomLabel(label))}`;
  // A teaching label can claim a name before staff create its catalogue record.
  // New inventory must not change that existing label's physical identity.
  const reservedNames = new Set([
    ...claims.keys(),
    ...offerings.flatMap((offering) =>
      offering.slots.map((slot) => key(cleanDemoRoomLabel(slot.room))),
    ),
  ]);
  const findRoom = (label: string) => rooms.find((room) => room._id.toString() === physical(label));
  const rangeCache = new Map<string, TimeRange[]>();
  const occurrences = (
    offering: DemoLocationOffering,
    slot: DemoLocationOffering["slots"][number],
  ) => {
    const cacheKey = `${offering.academicTermId}/${slot.day}/${slot.startTime}/${slot.endTime}`;
    const cached = rangeCache.get(cacheKey);
    if (cached) return cached;
    const term = termById.get(offering.academicTermId);
    if (
      !term ||
      !Number.isFinite(+term.teachingStartsAt) ||
      !Number.isFinite(+term.teachingEndsAt) ||
      term.teachingEndsAt < term.teachingStartsAt
    )
      throw new Error(`Missing or invalid teaching dates: ${offering.academicTermId}.`);
    if (
      !Number.isInteger(slot.day) ||
      slot.day < 0 ||
      slot.day > 6 ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.startTime) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.endTime) ||
      slot.startTime >= slot.endTime
    )
      throw new Error(`Invalid lesson time: ${offering.courseCode}/${slot.id}.`);
    const result: TimeRange[] = [];
    const last = cairoLocalParts(term.teachingEndsAt).date;
    for (
      let date = cairoLocalParts(term.teachingStartsAt).date;
      date <= last;
      date = nextCalendarDate(date)
    ) {
      if (new Date(`${date}T12:00:00Z`).getUTCDay() !== slot.day) continue;
      const day = migrationDay(date);
      result.push(
        ...day
          .wallRanges(slot.startTime, slot.endTime)
          .filter(
            (range) =>
              range.startsAt >= term.teachingStartsAt && range.startsAt <= term.teachingEndsAt,
          ),
      );
    }
    rangeCache.set(cacheKey, result);
    return result;
  };
  const demo = offerings.filter((offering) => offering.seedTag === demoSeedTag);
  const lessons = demo
    .flatMap((offering) =>
      offering.slots.map((slot) => ({ offering, slot, ranges: occurrences(offering, slot) })),
    )
    .sort(
      (a, b) =>
        Number(b.slot.component === "lecture") - Number(a.slot.component === "lecture") ||
        a.slot.day - b.slot.day ||
        a.slot.startTime.localeCompare(b.slot.startTime) ||
        a.offering._id.toString().localeCompare(b.offering._id.toString()) ||
        a.slot.id.localeCompare(b.slot.id),
    );
  const occupied = offerings
    .filter((offering) => offering.seedTag !== demoSeedTag && offering.published)
    .flatMap((offering) =>
      offering.slots.map((slot) => ({
        location: physical(slot.room),
        ranges: occurrences(offering, slot),
      })),
    );
  const blocked = [...reservations, ...blocks];
  const halls = rooms
    .filter(
      (room) => room.seedTag === demoSeedTag && room.locationType === "lecture-hall" && room.active,
    )
    .sort(
      (a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)) || a.code.localeCompare(b.code),
    );
  const alternatives = (component: string) =>
    [
      ...new Set(
        lessons
          .filter((lesson) => lesson.slot.component === component)
          .map((lesson) => cleanDemoRoomLabel(lesson.slot.room)),
      ),
    ].sort();
  const newRooms: {
    code: string;
    locationType: "room" | "lecture-hall";
    capacity: number;
    facilities: string[];
    openingHours: { day: number; startTime: string; endTime: string }[];
  }[] = [];
  const changes: {
    offeringId: string;
    courseCode: string;
    academicTermId: string;
    slotId: string;
    component: string;
    before: string;
    after: string;
  }[] = [];
  for (const lesson of lessons) {
    const { offering, slot, ranges } = lesson;
    const cleaned = cleanDemoRoomLabel(slot.room);
    const source = findRoom(cleaned);
    const eligible = (label: string) => {
      if (!label) return false;
      const room = findRoom(label);
      if (
        slot.component === "lecture" &&
        (!room || room.locationType !== "lecture-hall" || room.seedTag !== demoSeedTag)
      )
        return false;
      if (slot.component !== "lecture" && room?.locationType === "lecture-hall") return false;
      if (
        room &&
        (!room.active ||
          room.capacity < Math.max(slot.maximumCapacity, slot.assignedStudentCount) ||
          !room.openingHours.some(
            (hours) =>
              hours.day === slot.day &&
              hours.startTime <= slot.startTime &&
              hours.endTime >= slot.endTime,
          ))
      )
        return false;
      // Relocations retain all recorded facilities. Uncatalogued demo locations can
      // only be reused within the same teaching component; no real metadata is invented.
      if (
        label !== cleaned &&
        source?.facilities.length &&
        (!room || source.facilities.some((facility) => !room.facilities.includes(facility)))
      )
        return false;
      if (
        label !== cleaned &&
        !room &&
        !lessons.some(
          (other) =>
            other.slot.component === slot.component &&
            cleanDemoRoomLabel(other.slot.room) === label &&
            other.slot.maximumCapacity >= Math.max(slot.maximumCapacity, slot.assignedStudentCount),
        )
      )
        return false;
      const location = physical(label);
      if (
        occupied.some(
          (other) =>
            other.location === location &&
            ranges.some((range) => other.ranges.some((otherRange) => overlaps(range, otherRange))),
        )
      )
        return false;
      return !blocked.some(
        (block) => block.roomId === location && ranges.some((range) => overlaps(range, block)),
      );
    };
    const candidates =
      slot.component === "lecture"
        ? [slot.room, ...halls.map((room) => room.code)]
        : [
            cleaned,
            ...alternatives(slot.component),
            ...newRooms
              .filter(
                (room) =>
                  room.locationType === "room" &&
                  (slot.component === "lab"
                    ? room.code.startsWith("Demo Lab ")
                    : room.code.startsWith("Demo C")),
              )
              .map((room) => room.code),
          ];
    let destination = [...new Set(candidates)].find(eligible);
    if (!destination) {
      // New inventory is explicitly fictional and is inserted atomically with the
      // assignments. Never enlarge or overwrite staff-managed room metadata.
      let number = 1;
      const codeAt = (value: number) =>
        slot.component === "lecture"
          ? `H${value}`
          : slot.component === "lab"
            ? `Demo Lab ${value}`
            : `Demo C${value}.101`;
      while (reservedNames.has(key(codeAt(number)))) number++;
      const code = codeAt(number);
      const capacity = Math.max(slot.maximumCapacity, slot.assignedStudentCount);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
        errors.push(`Invalid location capacity: ${offering.courseCode}/${slot.id}.`);
        continue;
      }
      const added = {
        code,
        locationType: slot.component === "lecture" ? ("lecture-hall" as const) : ("room" as const),
        capacity,
        facilities: [...(source?.facilities ?? [])],
        openingHours: [{ day: slot.day, startTime: slot.startTime, endTime: slot.endTime }],
      };
      newRooms.push(added);
      const room = {
        ...added,
        _id: `new:${code}`,
        revision: 1,
        aliases: [code],
        aliasKeys: [key(code)],
        active: true,
        seedTag: demoSeedTag,
      };
      rooms.push(room);
      claims.set(key(code), room._id);
      reservedNames.add(key(code));
      if (added.locationType === "lecture-hall") halls.push(room);
      destination = code;
    }
    occupied.push({ location: physical(destination), ranges });
    if (destination !== slot.room)
      changes.push({
        offeringId: offering._id.toString(),
        courseCode: offering.courseCode,
        academicTermId: offering.academicTermId,
        slotId: slot.id,
        component: slot.component,
        before: slot.room,
        after: destination,
      });
  }
  return {
    demoOfferingCount: demo.length,
    lessonCount: lessons.length,
    changes,
    catalogueChanges,
    newRooms,
    blockers: [...new Set(errors)],
    conflictFree: errors.length === 0,
  };
}
