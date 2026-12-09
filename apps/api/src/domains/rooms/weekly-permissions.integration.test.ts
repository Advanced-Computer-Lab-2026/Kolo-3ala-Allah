import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { beforeAll, afterAll, expect, it } from "vitest";
import { createRoomService } from "./service.js";
import { roomAvailabilityService } from "./availability-service.js";
import { reservationOpeningHours } from "./reservation-hours.js";
import { reservationPermissionSchema } from "./contract.js";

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
const hours = Array.from({ length: 7 }, (_, day) => ({
  day,
  startTime: "08:00",
  endTime: "18:00",
}));
it("restricts weekly permissions to physical hours and rejects invalid or overlapping intervals", () => {
  expect(reservationOpeningHours({ openingHours: hours, reservationMode: "closed" })).toEqual([]);
  expect(
    reservationOpeningHours({
      openingHours: hours,
      reservationMode: "selected-weekly",
      reservationHours: [{ day: 1, startTime: "07:00", endTime: "10:00" }],
    }),
  ).toEqual([{ day: 1, startTime: "08:00", endTime: "10:00" }]);
  expect(
    reservationPermissionSchema.safeParse({ revision: 1, mode: "selected-weekly", hours: [] })
      .success,
  ).toBe(false);
  expect(
    reservationPermissionSchema.safeParse({ revision: 1, mode: "all-free", hours: [hours[0]] })
      .success,
  ).toBe(false);
  expect(
    reservationPermissionSchema.safeParse({
      revision: 1,
      mode: "selected-weekly",
      hours: [hours[0], hours[0]],
    }).success,
  ).toBe(false);
});
it("inspects closed rooms, applies permissions atomically, rejects stale and out-of-hours writes, and closes future access without changing opening hours", async () => {
  const created = await service.createRoom({
    code: "Fictional weekly room",
    building: "Demo",
    capacity: 20,
    facilities: [],
    aliases: [],
    openingHours: hours,
    active: true,
  });
  const query = {
    date: "2090-01-02",
    durationMinutes: 30,
    attendance: 1,
    facilities: [],
    offset: 0,
    limit: 50,
  };
  expect((await roomAvailabilityService.findAvailability(query)).total).toBe(0);
  expect(
    (await roomAvailabilityService.inspectAvailability(created.id, query.date))!.intervals,
  ).toHaveLength(1);
  const day = new Date(query.date + "T12:00:00Z").getUTCDay();
  await expect(
    service.setReservationPermissions(
      created.id,
      {
        revision: 1,
        mode: "selected-weekly",
        hours: [{ day, startTime: "07:00", endTime: "10:00" }],
      },
      "fictional-staff",
    ),
  ).rejects.toThrow("physical opening hours");
  const outcomes = await Promise.allSettled(
    [1, 2].map(() =>
      service.setReservationPermissions(
        created.id,
        {
          revision: 1,
          mode: "selected-weekly",
          hours: [{ day, startTime: "10:00", endTime: "11:00" }],
        },
        "fictional-staff",
      ),
    ),
  );
  expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
  const available = await roomAvailabilityService.findAvailability(query);
  expect(available.total).toBe(1);
  expect(
    new Date(available.items[0]!.intervals[0]!.endsAt).getTime() -
      new Date(available.items[0]!.intervals[0]!.startsAt).getTime(),
  ).toBe(3600000);
  const closed = await service.setReservationPermissions(
    created.id,
    { revision: 2, mode: "closed", hours: [] },
    "fictional-staff",
  );
  expect(closed!.openingHours).toEqual(hours);
  expect((await roomAvailabilityService.findAvailability(query)).total).toBe(0);
});
