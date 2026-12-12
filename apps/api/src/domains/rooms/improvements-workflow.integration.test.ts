import { randomBytes, randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { setTimeout } from "node:timers/promises";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createAuth } from "../../infrastructure/auth.js";
import { cairoDay } from "../../infrastructure/cairo-time.js";
import { createRoomDemoData, roomDemoAccounts } from "../../../scripts/room-demo-data.js";
import { reservationSchema } from "./reservation-contract.js";
import { roomAvailabilitySchema } from "./availability-contract.js";
import { roomSchema } from "./contract.js";

let mongo: MongoMemoryReplSet, server: Server, base: string;
let data: Awaited<ReturnType<typeof createRoomDemoData>>;
const cookies = new Map<string, string>();
const origin = "http://localhost:5173";
const password = randomBytes(18).toString("hex");
const previousEnv = {
  secret: process.env.BETTER_AUTH_SECRET,
  url: process.env.BETTER_AUTH_URL,
  origin: process.env.WEB_ORIGIN,
};
beforeAll(async () => {
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
  process.env.WEB_ORIGIN = origin;
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(mongo.getUri(), { dbName: "chronos_rooms_demo_improvements_test" });
  // Real Better Auth, real routes and production services; no injected sessions or service mocks.
  const auth = createAuth(mongoose.connection, async () => {
    throw new Error("Unexpected email.");
  });
  data = await createRoomDemoData(auth, password);
  server = createApp(auth).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  for (const account of roomDemoAccounts) {
    // Better Auth's production sign-in rule permits three attempts per ten seconds per peer.
    if (cookies.size === 3) await setTimeout(11_000);
    const response = await fetch(`${base}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: account.email, password }),
    });
    expect(response.status, await response.clone().text()).toBe(200);
    cookies.set(
      account.role,
      response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; "),
    );
  }
}, 90_000);
afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  await mongoose.disconnect();
  await mongo?.stop();
  for (const [key, value] of Object.entries({
    BETTER_AUTH_SECRET: previousEnv.secret,
    BETTER_AUTH_URL: previousEnv.url,
    WEB_ORIGIN: previousEnv.origin,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});
async function request(role: string, path: string, method = "GET", body?: unknown) {
  return fetch(`${base}/api${path}`, {
    method,
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie: cookies.get(role) ?? "",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function ok(role: string, path: string, method = "GET", body?: unknown, status = 200) {
  const response = await request(role, path, method, body);
  expect(response.status, await response.clone().text()).toBe(status);
  return response.json();
}
function range(start: string, end: string) {
  const value = cairoDay(data.date).wallRanges(start, end)[0]!;
  return { startsAt: value.startsAt.toISOString(), endsAt: value.endsAt.toISOString() };
}
async function available() {
  return roomAvailabilitySchema.parse(
    await ok(
      "normal-student",
      `/rooms/availability?date=${data.date}&durationMinutes=60&attendance=4`,
    ),
  );
}
function contains(
  page: Awaited<ReturnType<typeof available>>,
  roomId: string,
  start: string,
  end: string,
) {
  const wanted = range(start, end);
  return page.items.some(
    (room) =>
      room.id === roomId &&
      room.intervals.some(
        (slot) => slot.startsAt <= wanted.startsAt && slot.endsAt >= wanted.endsAt,
      ),
  );
}
describe("combined room reservation improvements: five real authenticated roles", () => {
  it("activates rooms, books for every personal role, protects teaching and delivers atomic closure cancellations", async () => {
    const room = roomSchema.parse(
      await ok("administrator", `/rooms/${data.candidate.id}/review`, "POST", {
        revision: data.candidate.revision,
      }),
    );
    expect(room.bookable).toBe(true);
    for (const role of [
      "normal-student",
      "advising-student",
      "advisor",
      "administrator",
      "coordinator",
    ]) {
      expect((await ok(role, "/rooms/facilities")).options).toContain("Whiteboard");
    }
    expect(contains(await available(), room.id, "10:00", "11:00")).toBe(true);
    const entries = [
      { role: "normal-student", roomId: room.id, start: "10:00", end: "11:00" },
      { role: "advising-student", roomId: data.enabled.id, start: "10:00", end: "11:00" },
      { role: "advisor", roomId: room.id, start: "11:00", end: "12:00" },
    ];
    const bookings = [];
    for (const entry of entries) {
      const input = {
        roomId: entry.roomId,
        ...range(entry.start, entry.end),
        purpose: `Fictional ${entry.role} final workflow`,
        attendance: 2,
        requestKey: randomUUID(),
      };
      const booking = reservationSchema.parse(
        await ok(entry.role, "/rooms/reservations", "POST", input, 201),
      );
      expect((await ok(entry.role, "/rooms/reservations", "POST", input)).id).toBe(booking.id);
      bookings.push({ ...entry, booking, input });
    }
    const publication = await request(
      "administrator",
      `/offerings/${data.draft.id}/publication`,
      "PATCH",
      { published: true },
    );
    expect(publication.status).toBe(409);
    expect(await publication.json()).toMatchObject({
      conflicts: [expect.objectContaining({ reservationId: bookings[0]!.booking.id })],
    });
    const closureInput = {
      roomId: room.id,
      ...range("10:00", "12:00"),
      reason: "Fictional final workflow maintenance",
      requestKey: randomUUID(),
    };
    const closure = await ok("coordinator", "/rooms/staff/blocks", "POST", closureInput, 201);
    expect(closure.cancelledReservationCount).toBe(2);
    expect(await ok("coordinator", "/rooms/staff/blocks", "POST", closureInput, 201)).toMatchObject(
      { id: closure.id, cancelledReservationCount: 2 },
    );
    const otherClosure = await ok(
      "administrator",
      "/rooms/staff/blocks",
      "POST",
      {
        ...closureInput,
        roomId: data.enabled.id,
        ...range("10:00", "11:00"),
        requestKey: randomUUID(),
      },
      201,
    );
    expect(otherClosure.cancelledReservationCount).toBe(1);
    const query = `dateFrom=${data.date}&dateTo=${data.date}`;
    for (const entry of bookings) {
      const own = await ok(entry.role, `/rooms/reservations?view=history&${query}`);
      expect(own.items).toEqual([
        expect.objectContaining({
          id: entry.booking.id,
          status: "cancelled",
          cancellationReason: closureInput.reason,
        }),
      ]);
      const otherIds = bookings
        .filter((item) => item.role !== entry.role)
        .map((item) => item.booking.id);
      expect(own.items.some((item: { id: string }) => otherIds.includes(item.id))).toBe(false);
      const notices = await ok(entry.role, "/notifications");
      const relevant = notices.items.filter(
        (item: { source?: { entityId: string } }) => item.source?.entityId === entry.booking.id,
      );
      expect(relevant).toHaveLength(2);
      expect(JSON.stringify(relevant)).toContain(closureInput.reason);
      expect((await request(entry.role, `/rooms/staff/reservations?${query}`)).status).toBe(403);
      expect((await ok(entry.role, "/rooms/reservations", "POST", entry.input)).status).toBe(
        "cancelled",
      );
    }
    const staff = await ok("coordinator", `/rooms/staff/reservations?status=cancelled&${query}`);
    expect(staff.total).toBe(3);
    expect(
      staff.items
        .map((item: { organizer: { fullName: string } }) => item.organizer.fullName)
        .sort(),
    ).toEqual(
      bookings
        .map(({ role }) => roomDemoAccounts.find((account) => account.role === role)!.name)
        .sort(),
    );
    expect(
      (await ok("advising-student", `/rooms/reservations?view=upcoming&${query}`)).items,
    ).toEqual([expect.objectContaining({ id: data.booking.id, status: "confirmed" })]);
    expect(contains(await available(), room.id, "10:00", "11:00")).toBe(false);
    await ok("coordinator", `/rooms/staff/blocks/${closure.id}/remove`, "POST", {
      reason: "Fictional maintenance finished",
    });
    await ok("administrator", `/rooms/staff/blocks/${otherClosure.id}/remove`, "POST", {
      reason: "Fictional maintenance finished",
    });
    expect(contains(await available(), room.id, "10:00", "11:00")).toBe(true);
    expect(contains(await available(), data.enabled.id, "10:00", "11:00")).toBe(true);
    expect((await ok("normal-student", `/rooms/reservations?view=upcoming&${query}`)).total).toBe(
      0,
    );
  }, 30_000);
});
