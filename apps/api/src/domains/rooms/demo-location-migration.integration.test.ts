import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { CourseOffering } from "../offerings/model.js";
import { AcademicTerm } from "../terms/model.js";
import { StudentSchedule, StandardScheduleTemplate } from "../schedules/model.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { previewDemoLocationChanges, applyDemoLocationChanges } from "./demo-location-migration.js";
let mongo: MongoMemoryReplSet;
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(mongo.getUri(), { monitorCommands: true });
  await Promise.all([
    Room.init(),
    RoomReservation.init(),
    RoomBlock.init(),
    AcademicTerm.init(),
    CourseOffering.init(),
    StudentSchedule.init(),
    StandardScheduleTemplate.init(),
  ]);
}, 60_000);
beforeEach(async () => {
  for (const model of [
    Room,
    RoomReservation,
    RoomBlock,
    AcademicTerm,
    CourseOffering,
    StudentSchedule,
    StandardScheduleTemplate,
  ])
    await model.collection.deleteMany({});
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
async function term(name = "Fictional term", date = "2026-12-07") {
  return AcademicTerm.create({
    name,
    academicYear: name,
    season: "winter",
    startsAt: new Date(`${date}T00:00:00Z`),
    endsAt: new Date(`${date}T23:59:00Z`),
    teachingStartsAt: new Date(`${date}T00:00:00Z`),
    teachingEndsAt: new Date(`${date}T23:59:00Z`),
    advisingDeadline: new Date(`${date}T00:00:00Z`),
    swapDeadline: new Date(`${date}T00:00:00Z`),
  });
}
const slot = (
  id: string,
  component = "lecture",
  room = "C1.101 (G2)",
  startTime = "10:00",
  endTime = "11:00",
) => ({
  id,
  component,
  room,
  startTime,
  endTime,
  day: 1,
  groupNumber: "2",
  sessionNumber: 1,
  maximumCapacity: 40,
  assignedStudentCount: 3,
});
async function offering(
  termId: string,
  courseCode = "DEMO 1",
  slots = [slot("lecture-2-1")],
  seedTag: string | null = demoSeedTag,
) {
  return CourseOffering.create({
    academicTermId: termId,
    courseCode,
    seedTag,
    published: true,
    revision: 4,
    slots,
  });
}
async function hall(code = "H1") {
  return Room.create({
    code,
    aliases: [code],
    aliasKeys: [code.toLowerCase()],
    locationType: "lecture-hall",
    seedTag: demoSeedTag,
    building: "Fictional halls",
    capacity: 40,
    active: true,
    bookable: false,
    openingHours: [{ day: 1, startTime: "08:00", endTime: "18:00" }],
  });
}
it("previews without writes and applies names/locations while preserving lesson and enrollment identity", async () => {
  const t = await term(),
    h = await hall();
  const o = await offering(t.id, "DEMO 1", [
    slot("lecture-2-1"),
    slot("tutorial-2-1", "tutorial", "C1.101 (G2)", "11:00", "12:00"),
  ]);
  const oldRooms = await Room.find().lean();
  const assignment = {
    courseCode: o.courseCode,
    offeringRevision: 4,
    slotIds: o.slots.map((item) => item.id),
  };
  await StudentSchedule.create({
    studentUserId: "fictional-student",
    academicTermId: t.id,
    kind: "standard",
    revision: 7,
    assignments: [assignment],
    seedTag: demoSeedTag,
  });
  await StandardScheduleTemplate.create({
    academicTermId: t.id,
    major: "MET",
    semester: 5,
    groupNumber: "2",
    assignments: [assignment],
  });
  const commands: string[] = [],
    client = mongoose.connection.getClient();
  const listener = (event: { commandName: string }) => commands.push(event.commandName);
  client.on("commandStarted", listener);
  const preview = await previewDemoLocationChanges();
  client.off("commandStarted", listener);
  expect(
    commands.some((name) =>
      ["insert", "update", "delete", "create", "createIndexes"].includes(name),
    ),
  ).toBe(false);
  expect(preview.conflictFree).toBe(true);
  expect(preview.changes.map((item) => item.after)).toEqual([h.code, "C1.101"]);
  expect((await applyDemoLocationChanges(preview.fingerprint)).updatedOfferings).toBe(1);
  const after = await CourseOffering.findById(o._id).lean();
  expect(after?.revision).toBe(5);
  expect(after?.slots.map(({ room: _room, ...rest }) => rest)).toEqual(
    o.toObject().slots.map(({ room: _room, ...rest }) => rest),
  );
  expect(await Room.find().lean()).toEqual(oldRooms);
  expect((await StudentSchedule.findOne().lean())?.assignments[0]).toMatchObject({
    offeringRevision: 5,
    slotIds: assignment.slotIds,
  });
  expect((await StudentSchedule.findOne().lean())?.revision).toBe(7);
  expect((await StandardScheduleTemplate.findOne().lean())?.assignments[0]?.offeringRevision).toBe(
    5,
  );
});
it("keeps adjacency and relocates true simultaneous physical-room collisions", async () => {
  const t = await term();
  await hall();
  await offering(t.id, "DEMO 1", [
    slot("a", "tutorial"),
    slot("b", "tutorial", "C1.101 (G3)"),
    slot("c", "tutorial", "C1.101 (G4)", "11:00", "12:00"),
  ]);
  const p = await previewDemoLocationChanges();
  expect(p.newRooms).toHaveLength(1);
  expect(p.changes.find((change) => change.slotId === "a")?.after).toBe("C1.101");
  expect(p.changes.find((change) => change.slotId === "b")?.after).toBe("Classroom C1.101");
  expect(p.changes.find((change) => change.slotId === "c")?.after).toBe("C1.101");
  await applyDemoLocationChanges(p.fingerprint);
  expect((await previewDemoLocationChanges()).changes).toEqual([]);
});
it("protects non-demo teaching across overlapping terms but reuses halls in disjoint terms", async () => {
  const t = await term(),
    other = await term("Other"),
    later = await term("Later", "2026-12-14");
  await hall();
  const unrelated = await offering(other.id, "OTHER", [slot("fixed", "lecture", "H1")], null);
  await offering(t.id);
  await offering(later.id, "LATER");
  const before = unrelated.toObject();
  const p = await previewDemoLocationChanges();
  expect(p.newRooms.map((room) => room.code)).toEqual(["H2"]);
  expect(p.changes.find((change) => change.courseCode === "DEMO 1")?.after).toBe("H2");
  expect(p.changes.find((change) => change.courseCode === "LATER")?.after).toBe("H1");
  await applyDemoLocationChanges(p.fingerprint);
  expect(await CourseOffering.findById(unrelated._id).lean()).toEqual(before);
});
it.each(["reservation", "block"])(
  "preserves %s records and avoids their Cairo teaching occurrence",
  async (kind) => {
    const t = await term(),
      h = await hall();
    await offering(t.id);
    const data = {
      roomId: h.id,
      startsAt: new Date("2026-12-07T08:30:00Z"),
      endsAt: new Date("2026-12-07T09:00:00Z"),
    };
    if (kind === "reservation") await RoomReservation.create(data);
    else await RoomBlock.create(data);
    const before =
      kind === "reservation" ? await RoomReservation.find().lean() : await RoomBlock.find().lean();
    const p = await previewDemoLocationChanges();
    expect(p.changes[0]?.after).toBe("H2");
    await applyDemoLocationChanges(p.fingerprint);
    expect(
      kind === "reservation" ? await RoomReservation.find().lean() : await RoomBlock.find().lean(),
    ).toEqual(before);
  },
);
it("requires explicit catalogue ownership review and preserves IDs and historical labels", async () => {
  const t = await term();
  await offering(t.id, "DEMO 1", [slot("tutorial", "tutorial")]);
  const room = await Room.create({
    code: "C1.101 (G2)",
    aliases: ["C1.101 (G2)"],
    aliasKeys: ["c1.101 (g2)"],
    building: "Fictional",
    capacity: 40,
    openingHours: [{ day: 1, startTime: "08:00", endTime: "18:00" }],
  });
  const booking = await RoomReservation.create({
    roomId: room.id,
    roomCode: room.code,
    status: "cancelled",
    startsAt: new Date("2026-12-07T08:00Z"),
    endsAt: new Date("2026-12-07T09:00Z"),
  });
  const p = await previewDemoLocationChanges();
  expect(p.blockers[0]).toContain("ownership review");
  await expect(applyDemoLocationChanges(p.fingerprint)).rejects.toThrow("ownership review");
  const reviewed = await previewDemoLocationChanges([room.id]);
  await applyDemoLocationChanges(reviewed.fingerprint, [room.id]);
  expect((await Room.findById(room._id).lean())?.code).toBe("C1.101");
  expect(await RoomReservation.findById(booking._id).lean()).toEqual(booking.toObject());
});
it("blocks duplicate canonical catalogue claims without merging or deleting history", async () => {
  const t = await term();
  await offering(t.id);
  const a = await Room.create({
    code: "C1.101 (G2)",
    aliases: ["C1.101 (G2)"],
    aliasKeys: ["c1.101 (g2)"],
    building: "Fictional",
    capacity: 40,
  });
  await Room.create({
    code: "C1.101",
    aliases: ["C1.101"],
    aliasKeys: ["c1.101"],
    building: "Fictional",
    capacity: 40,
  });
  const p = await previewDemoLocationChanges([a.id]);
  expect(p.blockers.some((message) => message.includes("Duplicate physical"))).toBe(true);
  await expect(applyDemoLocationChanges(p.fingerprint, [a.id])).rejects.toThrow(
    "Duplicate physical",
  );
  expect(await Room.countDocuments()).toBe(2);
});
it("rejects stale previews before changing business records", async () => {
  const t = await term();
  const o = await offering(t.id);
  const p = await previewDemoLocationChanges();
  await CourseOffering.updateOne({ _id: o._id }, { $inc: { revision: 1 } });
  await expect(applyDemoLocationChanges(p.fingerprint)).rejects.toThrow("changed");
  expect(await Room.countDocuments()).toBe(0);
  expect((await CourseOffering.findById(o._id).lean())?.slots[0]?.room).toBe("C1.101 (G2)");
});
it("rolls back new stock, offering writes and schedule references on a later failure", async () => {
  const t = await term();
  await offering(t.id);
  await offering(t.id, "DEMO 2");
  await StudentSchedule.create({
    studentUserId: "rollback",
    academicTermId: t.id,
    kind: "advising",
    revision: 1,
    assignments: [{ courseCode: "DEMO 1", offeringRevision: 4, slotIds: ["lecture-2-1"] }],
  });
  const schedulesBefore = await StudentSchedule.find().lean();
  const before = await CourseOffering.find().sort({ _id: 1 }).lean();
  const p = await previewDemoLocationChanges();
  const original = CourseOffering.updateOne.bind(CourseOffering);
  let calls = 0;
  vi.spyOn(CourseOffering, "updateOne").mockImplementation(((
    ...args: Parameters<typeof original>
  ) => {
    if (++calls === 2) throw new Error("Injected migration failure");
    return original(...args);
  }) as typeof CourseOffering.updateOne);
  await expect(applyDemoLocationChanges(p.fingerprint)).rejects.toThrow(
    "Injected migration failure",
  );
  expect(await Room.countDocuments()).toBe(0);
  expect(await CourseOffering.find().sort({ _id: 1 }).lean()).toEqual(before);
  expect(await StudentSchedule.find().lean()).toEqual(schedulesBefore);
});
it("serializes competing applies and a fresh repeated apply changes nothing", async () => {
  const t = await term();
  await offering(t.id);
  const p = await previewDemoLocationChanges();
  const results = await Promise.allSettled([
    applyDemoLocationChanges(p.fingerprint),
    applyDemoLocationChanges(p.fingerprint),
  ]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(await Room.countDocuments()).toBe(1);
  const next = await previewDemoLocationChanges();
  expect(next.changes).toEqual([]);
  expect(next.newRooms).toEqual([]);
  expect((await applyDemoLocationChanges(next.fingerprint)).updatedOfferings).toBe(0);
});
it("preserves recorded facilities and undersized staff rooms by adding closed fictional stock", async () => {
  const t = await term();
  await hall();
  const room = await Room.create({
    code: "C1.101",
    aliases: ["C1.101"],
    aliasKeys: ["c1.101"],
    building: "Fictional",
    capacity: 4,
    facilities: ["Projector"],
    openingHours: [],
  });
  await offering(t.id);
  const p = await previewDemoLocationChanges();
  expect(p.newRooms[0]).toMatchObject({ code: "H2", facilities: ["Projector"], capacity: 40 });
  await applyDemoLocationChanges(p.fingerprint);
  expect(await Room.findById(room._id).lean()).toEqual(room.toObject());
  expect(await Room.findOne({ code: "H2" }).lean()).toMatchObject({
    bookable: false,
    seedTag: demoSeedTag,
    facilities: ["Projector"],
  });
});
it("does not advance already-stale schedule pointers", async () => {
  const t = await term();
  await offering(t.id);
  await StudentSchedule.create({
    studentUserId: "stale",
    academicTermId: t.id,
    kind: "advising",
    revision: 1,
    assignments: [{ courseCode: "DEMO 1", offeringRevision: 2, slotIds: ["lecture-2-1"] }],
  });
  const p = await previewDemoLocationChanges();
  await applyDemoLocationChanges(p.fingerprint);
  expect((await StudentSchedule.findOne().lean())?.assignments[0]?.offeringRevision).toBe(2);
});

it("respects Cairo daylight-saving gaps and the inclusive teaching-start boundary", async () => {
  const t = await term("DST", "2026-04-24");
  // Cairo jumps from 23:59 to 01:00; the surviving 01:00–01:30 interval is occupied.
  await AcademicTerm.updateOne(
    { _id: t._id },
    { $set: { teachingStartsAt: new Date("2026-04-23T21:00:00Z") } },
  );
  const h = await Room.create({
    code: "H1",
    aliases: ["H1"],
    aliasKeys: ["h1"],
    locationType: "lecture-hall",
    seedTag: demoSeedTag,
    building: "Fictional",
    capacity: 40,
    openingHours: [{ day: 5, startTime: "00:30", endTime: "01:30" }],
  });
  await offering(t.id, "DST", [{ ...slot("dst", "lecture", "C1.101", "00:30", "01:30"), day: 5 }]);
  await RoomReservation.create({
    roomId: h.id,
    startsAt: new Date("2026-04-23T22:00:00Z"),
    endsAt: new Date("2026-04-23T22:30:00Z"),
  });
  const p = await previewDemoLocationChanges();
  expect(p.changes[0]?.after).toBe("H2");
  expect(p.conflictFree).toBe(true);
});
it("does not reserve dates outside the teaching period, and accepts adjacent bookings", async () => {
  const t = await term(),
    h = await hall();
  await offering(t.id);
  await RoomReservation.create({
    roomId: h.id,
    startsAt: new Date("2026-12-14T08:00Z"),
    endsAt: new Date("2026-12-14T09:00Z"),
  });
  await RoomReservation.create({
    roomId: h.id,
    startsAt: new Date("2026-12-07T09:00Z"),
    endsAt: new Date("2026-12-07T10:00Z"),
  });
  expect((await previewDemoLocationChanges()).changes[0]?.after).toBe("H1");
});
it("fails safely on missing term data without changing records", async () => {
  await offering(new mongoose.Types.ObjectId().toString());
  await expect(previewDemoLocationChanges()).rejects.toThrow("Missing or invalid teaching dates");
  expect(await Room.countDocuments()).toBe(0);
});

it("treats non-demo suffixed teaching as the same physical room without rewriting it", async () => {
  const t = await term();
  const fixed = await offering(t.id, "OTHER", [slot("fixed", "tutorial", "C1.101 (G9)")], null);
  await offering(t.id, "DEMO", [slot("move", "tutorial", "C1.101 (G2)")]);
  const p = await previewDemoLocationChanges();
  expect(p.changes[0]?.after).toBe("Classroom C1.101");
  await applyDemoLocationChanges(p.fingerprint);
  expect(await CourseOffering.findById(fixed._id).lean()).toEqual(fixed.toObject());
});
it("repairs reviewed suffix-bearing alias keys and leaves unrelated metadata untouched", async () => {
  const room = await Room.create({
    code: "C1.101",
    aliases: ["C1.101"],
    aliasKeys: ["c1.101 (g2)"],
    building: "Fictional",
    capacity: 40,
  });
  const unrelated = await Room.create({
    code: "Other",
    aliases: ["Other alias"],
    aliasKeys: ["other alias"],
    building: "Fictional",
    capacity: 40,
  });
  const p = await previewDemoLocationChanges([room.id]);
  expect(p.catalogueChanges).toHaveLength(1);
  await applyDemoLocationChanges(p.fingerprint, [room.id]);
  expect((await Room.findById(room._id).lean())?.aliasKeys).toEqual(["c1.101"]);
  expect(await Room.findById(unrelated._id).lean()).toEqual(unrelated.toObject());
});

it("does not claim an uncatalogued hall name already used by non-demo teaching", async () => {
  const t = await term();
  await offering(t.id, "OTHER", [slot("fixed", "lecture", "H1")], null);
  await offering(t.id);
  const p = await previewDemoLocationChanges();
  expect(p.newRooms.map((room) => room.code)).toEqual(["H2"]);
  expect(p.changes[0]?.after).toBe("H2");
});
