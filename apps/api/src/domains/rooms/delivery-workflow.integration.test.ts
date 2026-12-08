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
  await mongoose.connect(mongo.getUri(), { dbName: "chronos_rooms_demo_delivery_test" });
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
describe("room delivery: real authenticated HTTP workflow on a disposable replica set", () => {
  it("discovers an uncatalogued label and requires explicit verified capacity and review", async () => {
    const discovery = await ok("coordinator", "/rooms/discovery");
    expect(discovery.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: "DEMO-303" })]),
    );
    const input = {
      code: "DEMO-303",
      building: "Fictional campus",
      aliases: [" DEMO-303 "],
      openingHours: [{ day: cairoDay(data.date).day, startTime: "08:00", endTime: "18:00" }],
      facilities: [],
    };
    expect((await request("coordinator", "/rooms", "POST", input)).status).toBe(400);
    const room = await ok("coordinator", "/rooms", "POST", { ...input, capacity: 6 }, 201);
    expect(room.bookable).toBe(false);
    expect(contains(await available(), room.id, "09:00", "10:00")).toBe(false);
    await ok("administrator", `/rooms/${room.id}/review`, "POST", { revision: room.revision });
    expect(contains(await available(), room.id, "09:00", "10:00")).toBe(true);
  });
  it("discovers a teaching label, requires review, books safely, protects teaching, cancels and restores availability", async () => {
    const id = data.candidate.id;
    expect(contains(await available(), id, "10:00", "11:00")).toBe(false);
    const discovered = await ok("coordinator", "/rooms/discovery");
    expect(JSON.stringify(discovered)).not.toContain('"label":"DEMO-101"'); // Already catalogued, never duplicated.
    const room = roomSchema.parse(
      await ok("coordinator", `/rooms/${id}/review`, "POST", { revision: data.candidate.revision }),
    );
    expect(room.bookable).toBe(true);
    expect(contains(await available(), id, "10:00", "11:00")).toBe(true); // Draft does not occupy room.
    expect(contains(await available(), id, "14:00", "15:00")).toBe(false); // Published teaching does.
    const input = {
      roomId: id,
      ...range("10:00", "11:00"),
      purpose: "Fictional team design review",
      attendance: 4,
      requestKey: randomUUID(),
    };
    const created = reservationSchema.parse(
      await ok("normal-student", "/rooms/reservations", "POST", input, 201),
    );
    const replay = reservationSchema.parse(
      await ok("normal-student", "/rooms/reservations", "POST", input),
    );
    expect(replay.id).toBe(created.id);
    expect(contains(await available(), id, "10:00", "11:00")).toBe(false);
    expect(
      (
        await request("advising-student", "/rooms/reservations", "POST", {
          ...input,
          requestKey: randomUUID(),
        })
      ).status,
    ).toBe(409);
    const conflict = await request(
      "administrator",
      `/offerings/${data.draft.id}/publication`,
      "PATCH",
      { published: true },
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({
      conflicts: [{ reservationId: created.id, roomId: id }],
    });
    expect((await ok("administrator", `/offerings/${data.draft.id}`)).published).toBe(false);
    const closure = { roomId: id, ...range("10:00", "11:00"), reason: "Fictional maintenance" };
    expect((await request("coordinator", "/rooms/staff/blocks", "POST", closure)).status).toBe(409);
    const staff = await ok("coordinator", `/rooms/staff/reservations?reservationId=${created.id}`);
    expect(staff.items[0].organizer.fullName).toBe("Fictional Normal Student");
    expect(
      (
        await request("coordinator", `/rooms/staff/reservations/${created.id}/cancel`, "POST", {
          reason: " ",
        })
      ).status,
    ).toBe(400);
    const cancelled = await ok(
      "coordinator",
      `/rooms/staff/reservations/${created.id}/cancel`,
      "POST",
      { reason: "Fictional teaching recovery" },
    );
    expect(cancelled.status).toBe("cancelled");
    await ok("coordinator", `/rooms/staff/reservations/${created.id}/cancel`, "POST", {
      reason: "Repeated retry",
    });
    expect(contains(await available(), id, "10:00", "11:00")).toBe(true);
    const notices = await ok("normal-student", "/notifications");
    expect(
      notices.items.filter(
        (item: { source?: { entityId: string } }) => item.source?.entityId === created.id,
      ),
    ).toHaveLength(2);
    await ok("administrator", `/offerings/${data.draft.id}/publication`, "PATCH", {
      published: true,
    });
    expect(contains(await available(), id, "10:00", "11:00")).toBe(false);
    await ok("administrator", `/offerings/${data.draft.id}/publication`, "PATCH", {
      published: false,
    });
    const block = await ok("coordinator", "/rooms/staff/blocks", "POST", closure, 201);
    expect(contains(await available(), id, "10:00", "11:00")).toBe(false);
    await ok("coordinator", `/rooms/staff/blocks/${block.id}/remove`, "POST", {
      reason: "Fictional work complete",
    });
    expect(contains(await available(), id, "10:00", "11:00")).toBe(true);
  });

  it("keeps private records scoped, permits advising students and rejects unauthorized roles and origins", async () => {
    const input = {
      roomId: data.enabled.id,
      ...range("09:00", "10:00"),
      purpose: "Fictional advising study",
      attendance: 2,
      requestKey: randomUUID(),
    };
    const booking = await ok("advising-student", "/rooms/reservations", "POST", input, 201);
    expect(
      (await ok("normal-student", "/rooms/reservations?view=all")).items.some(
        (item: { id: string }) => item.id === booking.id,
      ),
    ).toBe(false);
    expect(JSON.stringify(await available())).not.toContain("Fictional advising study");
    expect(
      (await request("normal-student", `/rooms/reservations/${booking.id}/cancel`, "POST", {}))
        .status,
    ).toBe(404);
    for (const role of ["normal-student", "advising-student", "advisor"])
      expect((await request(role, "/rooms/staff/reservations")).status).toBe(403);
    for (const role of ["administrator", "coordinator"])
      expect((await request(role, "/rooms/reservations", "POST", input)).status).toBe(403);
    expect((await request("anonymous", "/rooms/availability?date=" + data.date)).status).toBe(401);
    const untrusted = await fetch(`${base}/api/rooms/reservations`, {
      method: "POST",
      headers: {
        Cookie: cookies.get("advising-student")!,
        Origin: "https://untrusted.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
    expect(untrusted.status).toBe(403);
    expect(
      (await ok("advising-student", `/rooms/reservations/${booking.id}/cancel`, "POST", {})).status,
    ).toBe("cancelled");
  });
  it("supports real advisor sign-in for personal booking without staff oversight", async () => {
    const booking = await ok(
      "advisor",
      "/rooms/reservations",
      "POST",
      {
        roomId: data.enabled.id,
        ...range("09:00", "10:00"),
        purpose: "Fictional advisor meeting",
        attendance: 2,
        requestKey: randomUUID(),
      },
      201,
    );
    expect((await ok("advisor", "/rooms/booking-policy")).maxUpcomingBookings).toBe(3);
    expect((await ok("advisor", "/rooms/reservations?view=all")).items[0].id).toBe(booking.id);
    expect((await request("advisor", "/rooms/staff/reservations")).status).toBe(403);
    expect(
      (await request("normal-student", `/rooms/reservations/${booking.id}/cancel`, "POST", {}))
        .status,
    ).toBe(404);
    expect(
      (await ok("advisor", `/rooms/reservations/${booking.id}/cancel`, "POST", {})).status,
    ).toBe("cancelled");
    const notices = await ok("advisor", "/notifications");
    expect(notices.items).toHaveLength(2);
  });
  it("refuses to reseed an existing demonstration database", async () => {
    const auth = createAuth(mongoose.connection, async () => {});
    await expect(createRoomDemoData(auth, password)).rejects.toThrow("empty chronos_rooms_demo_*");
  });
});
