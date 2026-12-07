import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import { AcademicTerm } from "../terms/model.js";
import { CourseOffering } from "../offerings/model.js";
import { getPublishedRoomOccupancy } from "../offerings/room-occupancy.js";
import { Room, RoomBookingPolicy } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { createRoomAvailabilityService } from "./availability-service.js";
import { roomAvailabilityQuerySchema, roomAvailabilitySchema } from "./availability-contract.js";
import { defaultBookingPolicy, InvalidRoomError } from "./service.js";

const service = createRoomAvailabilityService();
let mongo: MongoMemoryServer | undefined;
const query = (overrides: object = {}) =>
  roomAvailabilityQuerySchema.parse({ date: "2026-12-06", ...overrides });
const interval = (start: string, end: string) => ({
  startsAt: `2026-12-06T${start}:00.000Z`,
  endsAt: `2026-12-06T${end}:00.000Z`,
});
async function room(code = "C-204", overrides: object = {}) {
  return Room.create({
    code,
    building: "C",
    capacity: 8,
    aliases: [code, `Legacy ${code}`],
    aliasKeys: [code.toLowerCase(), `legacy ${code.toLowerCase()}`],
    facilities: ["Whiteboard", "Projector"],
    active: true,
    bookable: true,
    reviewedAt: new Date(),
    reviewedBy: "staff",
    openingHours: [{ day: 0, startTime: "09:00", endTime: "17:00" }],
    ...overrides,
  });
}
async function term(year: string, start = "2026-12-01T00:00:00Z", end = "2026-12-31T23:59:59Z") {
  return AcademicTerm.create({
    name: year,
    academicYear: year,
    season: "winter",
    startsAt: new Date(start),
    endsAt: new Date(end),
    teachingStartsAt: new Date(start),
    teachingEndsAt: new Date(end),
    advisingDeadline: new Date(end),
    swapDeadline: new Date(end),
  });
}
async function offering(
  termId: string,
  code: string,
  startTime: string,
  endTime: string,
  options: { published?: boolean; day?: number; label?: string } = {},
) {
  return CourseOffering.create({
    academicTermId: termId,
    courseCode: code,
    published: options.published ?? true,
    slots: [
      {
        id: "lecture-1",
        component: "lecture",
        groupNumber: "1",
        sessionNumber: 1,
        day: options.day ?? 0,
        startTime,
        endTime,
        room: options.label ?? " LEGACY c-204 ",
        maximumCapacity: 8,
        assignedStudentCount: 0,
      },
    ],
  });
}
describe("date-specific room availability persistence", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri(), { dbName: "chronos_room_availability_test" });
    await Promise.all([
      Room.init(),
      RoomBookingPolicy.init(),
      RoomReservation.init(),
      RoomBlock.init(),
      AcademicTerm.init(),
      CourseOffering.init(),
    ]);
  }, 60000);
  beforeEach(async () => {
    await Promise.all([
      Room.deleteMany({}),
      RoomBookingPolicy.deleteMany({}),
      RoomReservation.deleteMany({}),
      RoomBlock.deleteMany({}),
      AcademicTerm.deleteMany({}),
      CourseOffering.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });

  it("subtracts published teaching across overlapping terms using aliases, not student assignments", async () => {
    await room();
    const first = await term("2026/2027");
    const second = await term("2027/2028");
    const old = await term("2025/2026", "2025-01-01T00:00:00Z", "2025-12-31T23:59:59Z");
    await offering(first.id, "TEST 101", "10:00", "11:00");
    await offering(second.id, "TEST 102", "13:00", "14:00");
    await offering(first.id, "DRAFT 101", "11:00", "12:00", { published: false });
    await offering(first.id, "OTHER 101", "09:00", "17:00", { label: "Another room" });
    await offering(first.id, "MONDAY 101", "09:00", "17:00", { day: 1 });
    await offering(old.id, "OLD 101", "09:00", "17:00");
    const before = await CourseOffering.find().lean();
    const result = roomAvailabilitySchema.parse(await service.findAvailability(query()));
    expect(result.items[0]!.intervals).toEqual([
      interval("07:00", "08:00"),
      interval("09:00", "11:00"),
      interval("12:00", "15:00"),
    ]);
    expect(result.total).toBe(1);
    expect(await CourseOffering.find().lean()).toEqual(before);
    expect(await RoomReservation.countDocuments()).toBe(0);
  });

  it("uses inclusive teaching start/end for occurrence starts, matching weekly calendar semantics", async () => {
    const record = await term("2026/2027", "2026-12-06T07:00:00Z", "2026-12-06T08:00:00Z");
    await offering(record.id, "BOUNDARY 101", "10:00", "11:00", { label: "C-204" });
    expect(await getPublishedRoomOccupancy("2026-12-06", ["c-204"])).toHaveLength(1);
    await AcademicTerm.updateOne(
      { _id: record.id },
      {
        $set: {
          teachingStartsAt: new Date("2026-12-06T08:00:00.001Z"),
          teachingEndsAt: new Date("2026-12-06T09:00:00Z"),
        },
      },
    );
    expect(await getPublishedRoomOccupancy("2026-12-06", ["C-204"])).toEqual([]);
    await AcademicTerm.updateOne(
      { _id: record.id },
      {
        $set: {
          teachingStartsAt: new Date("2026-12-06T07:00:00Z"),
          teachingEndsAt: new Date("2026-12-06T07:59:59.999Z"),
        },
      },
    );
    expect(await getPublishedRoomOccupancy("2026-12-06", ["C-204"])).toEqual([]);
  });

  it("includes confirmed reservations and active dated blocks, clipping across day boundaries without leaking private data", async () => {
    const record = await room();
    const roomId = record.id;
    await RoomReservation.collection.insertOne({
      roomId,
      startsAt: new Date("2026-12-06T07:00:00Z"),
      endsAt: new Date("2026-12-06T08:00:00Z"),
      status: "confirmed",
      organizerId: "private-student",
      purpose: "private meeting",
    });
    await RoomReservation.create([
      {
        roomId,
        startsAt: new Date("2026-12-06T09:00:00Z"),
        endsAt: new Date("2026-12-06T10:00:00Z"),
        status: "cancelled",
      },
      {
        roomId,
        startsAt: new Date("2026-12-05T07:00:00Z"),
        endsAt: new Date("2026-12-05T08:00:00Z"),
        status: "confirmed",
      },
    ]);
    await RoomBlock.create([
      {
        roomId,
        startsAt: new Date("2026-12-06T08:00:00Z"),
        endsAt: new Date("2026-12-06T09:00:00Z"),
        active: true,
      },
      {
        roomId,
        startsAt: new Date("2026-12-06T09:00:00Z"),
        endsAt: new Date("2026-12-06T10:00:00Z"),
        active: false,
      },
      {
        roomId,
        startsAt: new Date("2026-12-05T18:00:00Z"),
        endsAt: new Date("2026-12-06T07:30:00Z"),
        active: true,
      },
      {
        roomId: "another-room",
        startsAt: new Date("2026-12-06T07:00:00Z"),
        endsAt: new Date("2026-12-06T15:00:00Z"),
        active: true,
      },
    ]);
    const result = await service.findAvailability(query());
    expect(result.items[0]!.intervals).toEqual([interval("09:00", "15:00")]);
    const response = JSON.stringify(result);
    for (const forbidden of [
      "organizer",
      "purpose",
      "private-student",
      "private meeting",
      "reviewedBy",
      "aliasKeys",
      "status",
    ])
      expect(response).not.toContain(forbidden);
  });

  it("filters capacity, all requested facilities, review state, active/bookable flags and opening day", async () => {
    await room("A-101");
    await room("A-102", { capacity: 2 });
    await room("A-103", { facilities: ["Whiteboard"] });
    await room("A-104", { active: false });
    await room("A-105", { bookable: false });
    await room("A-106", { reviewedAt: null });
    await room("A-107", { openingHours: [] });
    await room("A-108", { openingHours: [{ day: 1, startTime: "09:00", endTime: "17:00" }] });
    const result = await service.findAvailability(
      query({ attendance: 5, facilities: [" whiteboard ", "PROJECTOR"] }),
    );
    expect(result.items.map((item) => item.code)).toEqual(["A-101"]);
    expect(
      (await service.findAvailability(query({ facilities: "Unavailable facility" }))).items,
    ).toEqual([]);
  });

  it("paginates after excluding fully occupied rooms and keeps stable room ordering", async () => {
    const first = await room("A-101");
    await room("A-102");
    await room("A-103");
    await RoomBlock.create({
      roomId: first.id,
      startsAt: new Date("2026-12-06T07:00:00Z"),
      endsAt: new Date("2026-12-06T15:00:00Z"),
    });
    const result = await service.findAvailability(query({ limit: 1, offset: 1 }));
    expect(result.total).toBe(2);
    expect(result.items.map((item) => item.code)).toEqual(["A-103"]);
    expect((await service.findAvailability(query({ offset: 2 }))).items).toEqual([]);
  });

  it("uses current configurable policy for requested duration", async () => {
    await room();
    await expect(service.findAvailability(query({ durationMinutes: 15 }))).rejects.toThrow(
      InvalidRoomError,
    );
    await expect(service.findAvailability(query({ durationMinutes: 150 }))).rejects.toThrow(
      InvalidRoomError,
    );
    await RoomBookingPolicy.create({
      _id: "default",
      ...defaultBookingPolicy,
      incrementMinutes: 15,
      maxDurationMinutes: 60,
      revision: 1,
      updatedAt: new Date(),
      updatedBy: "staff",
    });
    expect((await service.findAvailability(query({ durationMinutes: 15 }))).total).toBe(1);
    await expect(service.findAvailability(query({ durationMinutes: 90 }))).rejects.toThrow(
      InvalidRoomError,
    );
  });

  it("expands spring-transition teaching on the correct Cairo date and ignores nonexistent opening minutes", async () => {
    await room("C-204", { openingHours: [{ day: 5, startTime: "00:00", endTime: "03:00" }] });
    const record = await term("2026/2027", "2026-01-01T00:00:00Z", "2026-12-31T23:59:59Z");
    await offering(record.id, "DST 101", "01:00", "02:00", { day: 5 });
    const result = await service.findAvailability(query({ date: "2026-04-24" }));
    expect(result.items[0]!.intervals).toEqual([
      { startsAt: "2026-04-23T23:00:00.000Z", endsAt: "2026-04-24T00:00:00.000Z" },
    ]);
  });

  it("blocks both occurrences of repeated fall teaching times and returns unambiguous free instants", async () => {
    await room("C-204", { openingHours: [{ day: 4, startTime: "23:00", endTime: "23:59" }] });
    const record = await term("2026/2027", "2026-01-01T00:00:00Z", "2026-12-31T23:59:59Z");
    await offering(record.id, "DST 102", "23:30", "23:45", { day: 4 });
    const result = await service.findAvailability(query({ date: "2026-10-29" }));
    expect(result.items[0]!.intervals).toEqual([
      { startsAt: "2026-10-29T20:00:00.000Z", endsAt: "2026-10-29T20:30:00.000Z" },
      { startsAt: "2026-10-29T21:00:00.000Z", endsAt: "2026-10-29T21:30:00.000Z" },
    ]);
  });

  it("returns an empty, valid page when no room can accommodate the request", async () => {
    expect(roomAvailabilitySchema.parse(await service.findAvailability(query()))).toEqual({
      date: "2026-12-06",
      timezone: "Africa/Cairo",
      durationMinutes: 30,
      items: [],
      total: 0,
      limit: 50,
      offset: 0,
    });
  });
});
