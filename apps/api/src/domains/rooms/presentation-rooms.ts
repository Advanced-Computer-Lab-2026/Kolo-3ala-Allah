import type { Auth } from "../../infrastructure/auth.js";
import { cairoDay, cairoLocalParts } from "../../infrastructure/cairo-time.js";
import { findTaggedDemoUser } from "../../infrastructure/demo-users.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { Event } from "../events/model.js";
import { readOfferingRoomLabels } from "../offerings/demo-location-records.js";
import { HallRequest } from "./hall-request-model.js";
import { Room } from "./model.js";
import { RoomBlock, RoomReservation } from "./occupancy-model.js";
import { normalizeRoomLabel } from "./service.js";

const locationTag = "chronos-campus-inventory-v1";
const historyKey = "ac956a84-8be9-432e-813f-12e25cdf376d";
const building = "Learning Commons";
const eventId = "fc7bfe32ec3bad9dbb9ed3ef";
const inventory = [
  { code: "LC-214", locationType: "room", capacity: 8, facilities: ["Whiteboard"] },
  { code: "LC-216", locationType: "room", capacity: 18, facilities: ["Whiteboard", "Projector"] },
  {
    code: "LC-301",
    locationType: "lecture-hall",
    capacity: 60,
    facilities: ["Projector", "Microphone"],
  },
] as const;
const history = [
  { account: "normal-student", purpose: "Algorithms study group" },
  { account: "advising-student", purpose: "Course planning meeting" },
] as const;

export async function provisionPresentationRooms(auth: Auth) {
  if (process.env.NODE_ENV === "production")
    throw new Error("Campus presentation fixtures cannot run in production.");

  const organizers = await Promise.all(
    history.map(async ({ account, purpose }) => ({
      user: await findTaggedDemoUser(auth, account),
      purpose,
    })),
  );
  const advisor = await findTaggedDemoUser(auth, "advisor");
  await RoomReservation.init();
  await Room.init();
  if (advisor) await Event.init();
  const now = new Date();
  const openingHours = Array.from({ length: 7 }, (_, day) => ({
    day,
    startTime: "08:00",
    endTime: "21:00",
  }));
  const previous = new Date(`${cairoLocalParts(now).date}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const day = cairoDay(previous.toISOString().slice(0, 10));

  await withCourseCatalogueMutation(async (session) => {
    if (advisor) {
      await Event.updateOne(
        { _id: eventId },
        {
          $setOnInsert: {
            ownerUserId: advisor.id,
            seedTag: locationTag,
            title: "Course planning workshop",
            description: "An advising session on planning prerequisites and course loads.",
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, session, runValidators: true, timestamps: false },
      );
    }
    await Room.updateMany(
      { seedTag: demoSeedTag, building: "Fictional lecture halls" },
      { $set: { building: "Lecture Centre" } },
      { session },
    );
    await Room.updateMany(
      { seedTag: demoSeedTag, building: "Fictional demo locations" },
      { $set: { building: "Teaching Centre" } },
      { session },
    );
    for (const room of inventory) {
      await Room.updateOne(
        { aliasKeys: room.code.toLowerCase() },
        {
          $setOnInsert: {
            ...room,
            seedTag: locationTag,
            building,
            aliases: [room.code],
            aliasKeys: [room.code.toLowerCase()],
            openingHours,
            reservationMode: "all-free",
            active: true,
            bookable: true,
            reviewedAt: now,
            reviewedBy: "campus-operations",
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, session, runValidators: true, timestamps: false },
      );
    }

    const studyRoom = await Room.findOne({ code: "LC-214", seedTag: locationTag }).session(session);
    if (!studyRoom) return;
    for (const [index, { user, purpose }] of organizers.entries()) {
      if (!user) continue;
      const [slot] = day.wallRanges(`${10 + index}:00`, `${10 + index}:30`);
      if (!slot) continue;
      await RoomReservation.updateOne(
        { organizerId: user.id, requestKey: historyKey },
        {
          $setOnInsert: {
            ...slot,
            roomId: studyRoom.id,
            roomCode: studyRoom.code,
            building: studyRoom.building,
            organizerName: user.name,
            organizerEmail: user.email,
            attendance: 3,
            purpose,
            status: "confirmed",
            createdAt: day.startsAt,
            updatedAt: day.startsAt,
          },
        },
        { upsert: true, session, runValidators: true, timestamps: false },
      );
    }
  });
}

const fixtureRooms = {
  seedTag: { $in: [locationTag, demoSeedTag, "chronos-bookable-demo-v1"] },
};

export async function deletePresentationRoomActivity(userIds: readonly string[]) {
  if (userIds.length === 0) return;
  const ownedByFixture = { $in: [...userIds] };
  await withCourseCatalogueMutation(async (session) => {
    const roomIds = (await Room.find(fixtureRooms).select("_id").session(session).lean()).map(
      (room) => room._id.toString(),
    );
    await HallRequest.deleteMany({ organizerId: ownedByFixture }, { session });
    await RoomReservation.deleteMany({ organizerId: ownedByFixture }, { session });
    const linkedEventIds = await HallRequest.distinct("eventId").session(session);
    await Event.deleteMany(
      { ownerUserId: ownedByFixture, _id: { $nin: linkedEventIds } },
      { session },
    );
    await RoomBlock.deleteMany(
      { createdBy: ownedByFixture, roomId: { $in: roomIds } },
      { session },
    );
  });
}

/** After teaching cleanup, remove only inventory with no surviving references. */
export async function deleteUnusedPresentationRooms() {
  await withCourseCatalogueMutation(async (session) => {
    const rooms = await Room.find(fixtureRooms).session(session).lean();
    if (!rooms.length) return;
    const occupiedRoomIds = new Set([
      ...(await RoomReservation.distinct("roomId").session(session)),
      ...(await HallRequest.distinct("roomId").session(session)),
      ...(await RoomBlock.distinct("roomId").session(session)),
    ]);
    const teachingLabels = new Set((await readOfferingRoomLabels(session)).map(normalizeRoomLabel));
    const unused = rooms.filter(
      (room) =>
        !occupiedRoomIds.has(room._id.toString()) &&
        ![room.code, ...room.aliases, ...room.aliasKeys].some((label) =>
          teachingLabels.has(normalizeRoomLabel(label)),
        ),
    );
    await Room.deleteMany(
      { ...fixtureRooms, _id: { $in: unused.map((room) => room._id) } },
      { session },
    );
  });
}
