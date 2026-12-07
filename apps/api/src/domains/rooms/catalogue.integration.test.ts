import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import { CourseOffering } from "../offerings/model.js";
import { Room, RoomBookingPolicy } from "./model.js";
import {
  createRoomSchema,
  roomSchema,
  roomPageSchema,
  discoveryPageSchema,
  bookingPolicySchema,
} from "./contract.js";
import {
  createRoomService,
  defaultBookingPolicy,
  InvalidRoomError,
  RoomConflictError,
} from "./service.js";

const service = createRoomService();
const input = (code = "C-204") =>
  createRoomSchema.parse({
    code,
    building: "C",
    capacity: 8,
    aliases: [" c.204 ", "C.204"],
    facilities: ["Whiteboard", " whiteboard "],
    openingHours: [{ day: 0, startTime: "09:00", endTime: "17:00" }],
  });
const query = { limit: 50, offset: 0 };
let mongo: MongoMemoryReplSet | undefined;

describe("room catalogue persistence and atomic staff changes", () => {
  beforeAll(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(mongo.getUri(), { dbName: "chronos_room_catalogue_test" });
    await Promise.all([Room.init(), RoomBookingPolicy.init(), CourseOffering.init()]);
  }, 60000);
  beforeEach(async () => {
    await Promise.all([
      Room.deleteMany({}),
      RoomBookingPolicy.deleteMany({}),
      CourseOffering.deleteMany({}),
    ]);
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });

  it("creates an unbookable room, normalizes aliases and records explicit review", async () => {
    const created = await service.createRoom(input());
    expect(roomSchema.parse(created)).toMatchObject({
      bookable: false,
      reviewedAt: null,
      reviewedBy: null,
      aliases: ["C-204", "c.204"],
      facilities: ["Whiteboard"],
      revision: 1,
    });
    const reviewed = await service.reviewRoom(created.id, created.revision, "coordinator-1");
    expect(reviewed).toMatchObject({ bookable: true, reviewedBy: "coordinator-1", revision: 2 });
    expect(new Date(reviewed!.reviewedAt!).toISOString()).toBe(reviewed!.reviewedAt);
    expect(await service.getRoom(created.id)).toEqual(reviewed);
  });

  it("requires active status and opening hours to enable booking", async () => {
    const noHours = await service.createRoom({ ...input(), openingHours: [] });
    await expect(service.reviewRoom(noHours.id, 1, "staff")).rejects.toThrow(InvalidRoomError);
    const inactive = await service.createRoom({ ...input("D-101"), aliases: [], active: false });
    await expect(service.reviewRoom(inactive.id, 1, "staff")).rejects.toThrow(InvalidRoomError);
    expect((await service.getRoom(noHours.id))!.bookable).toBe(false);
  });

  it("revalidates edits and disables booking until another explicit review", async () => {
    const created = await service.createRoom(input());
    await service.reviewRoom(created.id, 1, "staff");
    const edited = await service.updateRoom(created.id, { revision: 2, capacity: 12 });
    expect(edited).toMatchObject({ capacity: 12, bookable: false, reviewedAt: null, revision: 3 });
    await expect(service.updateRoom(created.id, { revision: 2, building: "D" })).rejects.toThrow(
      RoomConflictError,
    );
    await expect(service.reviewRoom(created.id, 2, "staff")).rejects.toThrow(RoomConflictError);
    expect((await service.getRoom(created.id))!.building).toBe("C");
  });

  it("retains archived rooms and their aliases, with explicit archive filtering", async () => {
    const created = await service.createRoom(input());
    await service.reviewRoom(created.id, 1, "staff");
    await service.updateRoom(created.id, { revision: 2, active: false });
    expect((await service.getRoom(created.id))!).toMatchObject({ active: false, bookable: false });
    expect((await service.listRooms({ ...query, status: "active" })).total).toBe(0);
    expect(
      roomPageSchema.parse(await service.listRooms({ ...query, status: "archived" })).total,
    ).toBe(1);
    await expect(service.createRoom({ ...input("D-101"), aliases: [" C.204 "] })).rejects.toThrow(
      RoomConflictError,
    );
  });

  it("atomically prevents aliases and codes from being claimed by two rooms", async () => {
    const results = await Promise.allSettled([
      service.createRoom(input()),
      service.createRoom({ ...input("D-101"), aliases: [" c-204 "] }),
    ]);
    expect(results.filter((item) => item.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((item) => item.status === "rejected")).toHaveLength(1);
    const rejected = results.find((item) => item.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(RoomConflictError);
    expect(await Room.countDocuments()).toBe(1);
  });

  it("rolls back a conflicting alias edit and preserves the room's previous details", async () => {
    const first = await service.createRoom(input());
    const second = await service.createRoom({ ...input("D-101"), aliases: [] });
    await expect(
      service.updateRoom(second.id, { revision: 1, aliases: [first.code], building: "Changed" }),
    ).rejects.toThrow(RoomConflictError);
    expect(await service.getRoom(second.id)).toMatchObject({
      building: "C",
      aliases: ["D-101"],
      revision: 1,
    });
  });

  it("discovers normalized teaching labels from drafts and published offerings without writes", async () => {
    // New isolated teaching fixtures: no existing demo or test helpers are modified.
    const slots = (rooms: string[]) =>
      rooms.map((room, index) => ({
        id: `lecture-${index}`,
        component: "lecture",
        groupNumber: "1",
        sessionNumber: index + 1,
        day: 0,
        startTime: "09:00",
        endTime: "10:00",
        room,
        maximumCapacity: 20,
      }));
    await CourseOffering.create([
      {
        academicTermId: "term",
        courseCode: "TEST 101",
        published: false,
        slots: slots([" C-204 ", "c-204", "D-101"]),
      },
      { academicTermId: "term", courseCode: "TEST 102", published: true, slots: slots(["E-101"]) },
    ]);
    const before = await CourseOffering.find().sort({ courseCode: 1 }).lean();
    const discovered = discoveryPageSchema.parse(await service.discoverRooms(query));
    expect(discovered.total).toBe(3);
    expect(discovered.items[0]).toEqual({ label: "C-204", aliases: ["C-204", "c-204"] });
    expect(await Room.countDocuments()).toBe(0);
    const created = await service.createRoom(input());
    await service.updateRoom(created.id, { revision: 1, active: false });
    expect((await service.discoverRooms({ limit: 1, offset: 1 })).items).toEqual([
      { label: "E-101", aliases: ["E-101"] },
    ]);
    expect((await service.discoverRooms(query)).total).toBe(2);
    expect(await CourseOffering.find().sort({ courseCode: 1 }).lean()).toEqual(before);
  });

  it("returns defaults without creating policy state and atomically rejects stale updates", async () => {
    expect(bookingPolicySchema.parse(await service.getPolicy())).toEqual({
      ...defaultBookingPolicy,
      revision: 0,
      updatedAt: null,
      updatedBy: null,
    });
    expect(await RoomBookingPolicy.countDocuments()).toBe(0);
    const results = await Promise.allSettled([
      service.updatePolicy({ ...defaultBookingPolicy, revision: 0, advanceDays: 7 }, "staff-1"),
      service.updatePolicy({ ...defaultBookingPolicy, revision: 0, advanceDays: 21 }, "staff-2"),
    ]);
    expect(results.filter((item) => item.status === "fulfilled")).toHaveLength(1);
    expect(results.find((item) => item.status === "rejected")?.reason).toBeInstanceOf(
      RoomConflictError,
    );
    const saved = await service.getPolicy();
    expect(saved.revision).toBe(1);
    expect([7, 21]).toContain(saved.advanceDays);
    const next = await service.updatePolicy({ ...defaultBookingPolicy, revision: 1 }, "staff-3");
    expect(next).toMatchObject({ ...defaultBookingPolicy, revision: 2, updatedBy: "staff-3" });
    expect(await service.getPolicy()).toEqual(next);
  });

  it("returns null for missing room operations", async () => {
    const id = new mongoose.Types.ObjectId().toString();
    expect(await service.getRoom(id)).toBeNull();
    expect(await service.updateRoom(id, { revision: 1, active: false })).toBeNull();
    expect(await service.reviewRoom(id, 1, "staff")).toBeNull();
  });
});
