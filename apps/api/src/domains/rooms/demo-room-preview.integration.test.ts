import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { CourseOffering } from "../offerings/model.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { previewDemoRoomNames } from "./demo-room-preview.js";

let mongo: MongoMemoryReplSet;
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(mongo.getUri(), {
    dbName: "chronos_room_naming_preview_test",
    monitorCommands: true,
  });
  await Promise.all([CourseOffering.init(), Room.init(), RoomBlock.init(), RoomReservation.init()]);
}, 60_000);
beforeEach(async () => {
  await Promise.all([
    CourseOffering.deleteMany({}),
    Room.deleteMany({}),
    RoomBlock.deleteMany({}),
    RoomReservation.deleteMany({}),
  ]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
function offering(code: string, room: string, tagged = true) {
  return CourseOffering.create({
    academicTermId: "fictional-term",
    courseCode: code,
    seedTag: tagged ? demoSeedTag : null,
    published: true,
    revision: 2,
    instructors: [],
    eligibleGroups: [],
    slots: [
      {
        id: "tutorial-2-1",
        groupNumber: "2",
        sessionNumber: 1,
        component: "tutorial",
        day: 1,
        startTime: "08:30",
        endTime: "10:30",
        room,
        maximumCapacity: 40,
        assignedStudentCount: 3,
      },
    ],
  });
}
function room(code: string) {
  return Room.create({
    code,
    building: "Fictional campus",
    capacity: 8,
    aliases: [code],
    aliasKeys: [code.toLowerCase()],
    openingHours: [],
  });
}
async function snapshot() {
  return Promise.all([
    CourseOffering.find().sort({ _id: 1 }).lean(),
    Room.find().sort({ _id: 1 }).lean(),
    RoomReservation.find().sort({ _id: 1 }).lean(),
    RoomBlock.find().sort({ _id: 1 }).lean(),
  ]);
}
it("previews tagged changes, duplicate claims and references without writes or private organizer data", async () => {
  const demo = await offering("DEMO 1", "C1.101 (G2)");
  await offering("OTHER 1", "Other room (G3)", false);
  const [base, duplicate, unrelated] = await Promise.all([
    room("C1.101"),
    room("C1.101 (G2)"),
    room("Other room (G3)"),
  ]);
  await RoomReservation.create({
    roomId: duplicate.id,
    organizerId: "private-owner",
    purpose: "Private purpose",
    startsAt: new Date("2030-01-01T08:00:00Z"),
    endsAt: new Date("2030-01-01T09:00:00Z"),
  });
  await RoomBlock.create({
    roomId: base.id,
    reason: "Private closure reason",
    startsAt: new Date("2030-01-01T08:00:00Z"),
    endsAt: new Date("2030-01-01T09:00:00Z"),
  });
  const before = await snapshot();
  const commands: string[] = [];
  const listener = (event: { commandName: string }) => commands.push(event.commandName);
  const client = mongoose.connection.getClient();
  client.on("commandStarted", listener);
  let result: Awaited<ReturnType<typeof previewDemoRoomNames>>;
  try {
    result = await previewDemoRoomNames();
  } finally {
    client.off("commandStarted", listener);
  }
  expect(
    commands.some((command) =>
      [
        "insert",
        "update",
        "delete",
        "findAndModify",
        "create",
        "createIndexes",
        "drop",
        "dropDatabase",
      ].includes(command),
    ),
  ).toBe(false);
  expect(await snapshot()).toEqual(before);
  expect(result).toMatchObject({
    mode: "preview-only",
    applyAvailable: false,
    summary: {
      scannedOfferings: 2,
      taggedDemoOfferings: 1,
      proposedSlotChanges: 1,
      catalogueCandidates: 2,
      duplicateCatalogueClaims: 1,
      untouchedNonDemoLabels: 1,
    },
    changes: [
      {
        offeringId: demo.id,
        slotId: "tutorial-2-1",
        groupNumber: "2",
        before: "C1.101 (G2)",
        after: "C1.101",
        day: 1,
        startTime: "08:30",
        endTime: "10:30",
        revision: 2,
      },
    ],
  });
  expect(result.catalogueCandidates.every((candidate) => candidate.requiresOwnershipReview)).toBe(
    true,
  );
  expect(result.catalogueCandidates.some((candidate) => candidate.roomId === unrelated.id)).toBe(
    false,
  );
  expect(result.duplicateCatalogueClaims[0]?.roomIds.sort()).toEqual(
    [base.id, duplicate.id].sort(),
  );
  expect(result.references).toEqual(
    expect.arrayContaining([
      { roomId: base.id, reservations: 0, blocks: 1 },
      { roomId: duplicate.id, reservations: 1, blocks: 0 },
    ]),
  );
  expect(JSON.stringify(result)).not.toMatch(
    /private-owner|Private purpose|Private closure reason/,
  );
  expect(result.pendingValidation.length).toBeGreaterThan(0);
});
it("reports malformed empty names and leaves unrelated parenthetical labels alone", async () => {
  await offering("DEMO 1", "(G2)");
  await offering("DEMO 2", "Room (Gym)");
  const report = await previewDemoRoomNames();
  expect(report.changes).toHaveLength(1);
  expect(report.invalidEmptyNames).toHaveLength(1);
});
it("is honest and repeatable when there are no tagged demo records", async () => {
  await offering("OTHER 1", "C1.101 (G2)", false);
  await room("C1.101 (G2)");
  const first = await previewDemoRoomNames(),
    second = await previewDemoRoomNames();
  expect(first.summary).toMatchObject({
    taggedDemoOfferings: 0,
    proposedSlotChanges: 0,
    catalogueCandidates: 0,
  });
  expect({ ...first, generatedAt: null }).toEqual({ ...second, generatedAt: null });
});
