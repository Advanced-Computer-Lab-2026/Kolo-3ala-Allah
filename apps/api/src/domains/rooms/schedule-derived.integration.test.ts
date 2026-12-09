import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { beforeAll, afterAll, expect, it } from "vitest";
import { createRoomService } from "./service.js";
import { roomAvailabilityService } from "./availability-service.js";

let mongo: MongoMemoryReplSet;
const service = createRoomService();
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(mongo.getUri());
}, 60000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
it("activates a room without manual hours or a separate review, and validates selected periods", async () => {
  const room = await service.createRoom({
    code: "C2.101",
    building: "C",
    capacity: 20,
    aliases: [],
    facilities: [],
    openingHours: [],
    active: true,
  });
  const preview = await roomAvailabilityService.inspectWeeklyAvailability(room.id);
  expect(preview?.intervals).toHaveLength(7);
  await expect(
    service.setReservationPermissions(
      room.id,
      {
        revision: room.revision,
        mode: "selected-weekly",
        scheduleDerived: true,
        hours: [{ day: 6, startTime: "07:00", endTime: "09:00" }],
      },
      "staff",
    ),
  ).rejects.toThrow("calculated free times");
  const enabled = await service.setReservationPermissions(
    room.id,
    { revision: room.revision, mode: "all-free", scheduleDerived: true, hours: [] },
    "staff",
  );
  expect(enabled?.bookable).toBe(true);
  expect(enabled?.openingHours).toHaveLength(7);
  expect(enabled?.reviewedBy).toBe("staff");
  const limited = await service.setReservationPermissions(
    room.id,
    {
      revision: enabled!.revision,
      mode: "selected-weekly",
      scheduleDerived: true,
      hours: [{ day: 6, startTime: "09:00", endTime: "10:00" }],
    },
    "staff",
  );
  expect(limited?.reservationHours).toEqual([{ day: 6, startTime: "09:00", endTime: "10:00" }]);
});
