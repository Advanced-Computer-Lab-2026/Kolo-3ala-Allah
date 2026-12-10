import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/infrastructure/auth.js";
import { cairoDay, cairoLocalParts, nextCalendarDate } from "../src/infrastructure/cairo-time.js";
import { Room } from "../src/domains/rooms/model.js";
import { RoomReservation } from "../src/domains/rooms/occupancy-model.js";
import { HallRequest } from "../src/domains/rooms/hall-request-model.js";
import { roomSchema, bookingPolicySchema } from "../src/domains/rooms/contract.js";
import { StudentProfile } from "../src/domains/accounts/model.js";
import { Club } from "../src/domains/clubs/model.js";
import { clubSchema } from "../src/domains/clubs/contract.js";
import { roomBlockSchema } from "../src/domains/rooms/staff-contract.js";
import { roomAvailabilitySchema } from "../src/domains/rooms/availability-contract.js";
import { reservationSchema } from "../src/domains/rooms/reservation-contract.js";
import { hallRequestViewSchema } from "../src/domains/rooms/hall-request-contract.js";
import { Notification } from "../src/domains/notifications/model.js";
import { AcademicTerm } from "../src/domains/terms/model.js";
import { CourseOffering } from "../src/domains/offerings/model.js";
import { withOfferingMutation } from "../src/domains/offerings/mutation.js";

// This runner never reads MONGODB_URI or connects to an application database.
// The fixed password is solely for fictional accounts in this disposable instance.
const password = "ChronosVerifyOnly123!";
const api = "http://127.0.0.1:4180";
const origin = "http://127.0.0.1:4185";
const serve = process.argv.includes("--serve");
assert(
  process.argv.slice(2).every((argument) => argument === "--serve"),
  "Use --serve or no arguments.",
);
process.env.NODE_ENV = "test";
process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
process.env.BETTER_AUTH_URL = api;
process.env.WEB_ORIGIN = origin;
const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
const databaseName = `chronos_room_verification_${randomUUID().replaceAll("-", "")}`;
let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
const checks: string[] = [];
const cookies = new Map<string, string>();
const accounts = [
  { key: "advisor", role: "advisor", email: "verify.advisor@guc.edu.eg" },
  { key: "peer", role: "advisor", email: "verify.peer@guc.edu.eg" },
  { key: "coordinator", role: "coordinator", email: "verify.coordinator@guc.edu.eg" },
  { key: "administrator", role: "administrator", email: "verify.admin@guc.edu.eg" },
  { key: "normal", role: "normal-student", email: "verify.normal@student.guc.edu.eg" },
  { key: "advising", role: "advising-student", email: "verify.advising@student.guc.edu.eg" },
  { key: "clubhead", role: "normal-student", email: "verify.clubhead@student.guc.edu.eg" },
] as const;
async function call(
  path: string,
  options: { actor?: string; method?: string; body?: unknown; expected?: number } = {},
) {
  const response = await fetch(api + path, {
    method: options.method ?? "GET",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      ...(options.actor ? { Cookie: cookies.get(options.actor)! } : {}),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  const body: unknown = await response.json();
  assert.equal(
    response.status,
    options.expected ?? 200,
    `${options.method ?? "GET"} ${path}: ${JSON.stringify(body)}`,
  );
  return body;
}
function passed(label: string) {
  checks.push(label);
  console.log(`PASS ${label}`);
}
try {
  await mongoose.connect(mongo.getUri(), { dbName: databaseName });
  assert.equal(mongoose.connection.name, databaseName);
  const auth = createAuth(mongoose.connection, async () => {
    throw new Error("Verification must not send mail.");
  });
  const context = await auth.$context;
  for (const account of accounts) {
    const user = await context.internalAdapter.createUser(
      {
        name: `Fictional ${account.key}`,
        email: account.email,
        emailVerified: true,
        role: account.role,
        active: true,
        advisorMembershipActive: account.role === "advisor",
      },
      { method: "admin" },
    );
    await context.internalAdapter.createAccount({
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      password: await context.password.hash(password),
    });
    if (account.key === "clubhead")
      await StudentProfile.create({
        userId: user.id,
        studentId: "64-90001",
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: "good-academic-standing",
        enrollmentStatus: "active",
      });
  }
  await Promise.all([
    Room.init(),
    RoomReservation.init(),
    HallRequest.init(),
    Notification.init(),
    AcademicTerm.init(),
    CourseOffering.init(),
    StudentProfile.init(),
    Club.init(),
  ]);
  const date = nextCalendarDate(cairoLocalParts(new Date()).date),
    day = cairoDay(date);
  const hours = Array.from({ length: 7 }, (_, weekday) => ({
    day: weekday,
    startTime: "08:00",
    endTime: "18:00",
  }));
  const common = {
    building: "Fictional verification campus",
    capacity: 30,
    facilities: ["Projector", "Whiteboard"],
    active: true,
    openingHours: hours,
  };
  const hall = await Room.create({
    ...common,
    code: "Verify H1",
    locationType: "lecture-hall",
    aliases: ["Verify H1"],
    aliasKeys: ["verify h1"],
  });
  const room = await Room.create({
    ...common,
    code: "Verify C1.101",
    aliases: ["Verify C1.101"],
    aliasKeys: ["verify c1.101"],
  });
  const term = await AcademicTerm.create({
    name: "Fictional verification term",
    academicYear: "verification",
    season: "winter",
    startsAt: day.startsAt,
    endsAt: new Date(day.endsAt.getTime() + 14 * 86400000),
    teachingStartsAt: day.startsAt,
    teachingEndsAt: new Date(day.endsAt.getTime() + 14 * 86400000),
    advisingDeadline: day.endsAt,
    swapDeadline: day.endsAt,
  });
  await CourseOffering.create({
    academicTermId: term.id,
    courseCode: "VERIFY 101",
    published: true,
    slots: [
      {
        id: "verify-lecture",
        component: "lecture",
        groupNumber: "1",
        sessionNumber: 1,
        day: day.day,
        startTime: "10:00",
        endTime: "11:00",
        room: hall.code,
        maximumCapacity: 20,
        assignedStudentCount: 0,
      },
    ],
  });
  server = createApp(auth).listen(4180, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server!.once("listening", resolve);
    server!.once("error", reject);
  });
  for (const account of accounts) {
    const signIn = () =>
      fetch(`${api}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ email: account.email, password }),
      });
    let response = await signIn();
    for (let retry = 0; response.status === 429 && retry < 3; retry++) {
      const seconds = Math.min(59, Math.max(1, Number(response.headers.get("retry-after")) || 11));
      await pause(seconds * 1000 + 250);
      response = await signIn();
    }
    assert.equal(response.status, 200, `Real sign-in for ${account.key}`);
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    assert(cookie);
    cookies.set(account.key, cookie);
  }
  passed("real authentication for all seven fictional accounts");
  const search = `/api/rooms/hall-requests/availability?date=${date}&durationMinutes=30&attendance=5`;
  await call(search, { expected: 401 });
  for (const actor of ["normal", "advising", "coordinator"])
    await call(search, { actor, expected: 403 });
  assert.equal(roomAvailabilitySchema.parse(await call(search, { actor: "advisor" })).total, 0);
  passed("student/anonymous hall exclusion and initially closed permissions");
  for (const location of [hall, room])
    await call(`/api/rooms/${location.id}/permissions`, {
      actor: "coordinator",
      method: "PUT",
      body: { revision: 1, mode: "all-free", hours: [] },
    });
  const inspection = z
    .object({
      intervals: z.array(z.object({ startsAt: z.iso.datetime(), endsAt: z.iso.datetime() })),
    })
    .parse(
      await call(`/api/rooms/${hall.id}/calculated-availability?date=${date}`, {
        actor: "coordinator",
      }),
    );
  const teaching = day.wallRanges("10:00", "11:00")[0]!;
  assert(
    !inspection.intervals.some(
      (range) =>
        new Date(range.startsAt) < teaching.endsAt && new Date(range.endsAt) > teaching.startsAt,
    ),
  );
  assert.equal(
    roomAvailabilitySchema.parse(await call(search, { actor: "advisor" })).items[0]?.code,
    hall.code,
  );
  assert(
    roomAvailabilitySchema
      .parse(await call(`/api/rooms/availability?date=${date}`, { actor: "normal" }))
      .items.every((item) => item.id !== hall.id),
  );
  passed("staff permissions and calculated availability subtract published teaching");
  const booking = (roomId: string, from = "14:00", until = "14:30") => ({
    roomId,
    startsAt: day.wallRanges(from, until)[0]!.startsAt.toISOString(),
    endsAt: day.wallRanges(from, until)[0]!.endsAt.toISOString(),
    purpose: "Fictional verification workshop",
    attendance: 5,
    requestKey: randomUUID(),
  });
  const post = (actor: string, path: string, body: unknown, expected = 200) =>
    call(path, { actor, method: "POST", body, expected });
  await post("normal", "/api/rooms/hall-requests", booking(hall.id), 403);
  await post("advisor", "/api/rooms/reservations", booking(hall.id), 403);
  assert.equal(
    reservationSchema.parse(await post("normal", "/api/rooms/reservations", booking(room.id), 201))
      .status,
    "confirmed",
  );
  const payload = booking(hall.id);
  const first = hallRequestViewSchema.parse(
    await post("advisor", "/api/rooms/hall-requests", payload, 201),
  );
  const peer = hallRequestViewSchema.parse(
    await post("peer", "/api/rooms/hall-requests", booking(hall.id), 201),
  );
  assert.equal(
    hallRequestViewSchema.parse(await post("advisor", "/api/rooms/hall-requests", payload)).id,
    first.id,
  );
  assert.equal(await RoomReservation.countDocuments({ roomId: hall.id }), 0);
  const pageSchema = z.object({ items: z.array(hallRequestViewSchema), total: z.number() });
  assert.equal(
    pageSchema.parse(
      await call(`/api/rooms/hall-requests?requestId=${first.id}`, { actor: "peer" }),
    ).total,
    0,
  );
  assert.equal(
    pageSchema.parse(
      await call("/api/rooms/hall-requests?status=pending", { actor: "coordinator" }),
    ).total,
    2,
  );
  passed("ordinary instant confirmation, nonholding hall requests, retry identity and ownership");
  const approved = hallRequestViewSchema.parse(
    await post("coordinator", `/api/rooms/hall-requests/${first.id}/decision`, {
      revision: 1,
      decision: "approve",
    }),
  );
  assert.equal(approved.status, "approved");
  assert(approved.reservationId);
  const originalTeaching = await CourseOffering.findOne({ academicTermId: term.id }).lean();
  assert(originalTeaching);
  await assert.rejects(
    withOfferingMutation(term.id, async (session) => {
      await CourseOffering.updateOne(
        { _id: originalTeaching._id },
        {
          $push: {
            slots: {
              ...originalTeaching.slots[0]!,
              id: "conflicting-verification-lecture",
              startTime: "14:00",
              endTime: "14:30",
            },
          },
        },
        { session },
      );
    }),
    /conflicts with confirmed room reservations/,
  );
  assert.deepEqual(
    (await CourseOffering.findById(originalTeaching._id).lean())!.slots,
    originalTeaching.slots,
  );
  passed("published teaching mutation conflicts roll back without moving confirmed bookings");
  await post(
    "administrator",
    `/api/rooms/hall-requests/${peer.id}/decision`,
    { revision: 1, decision: "approve" },
    409,
  );
  assert.equal(
    hallRequestViewSchema.parse(
      await post("administrator", `/api/rooms/hall-requests/${peer.id}/decision`, {
        revision: 1,
        decision: "reject",
        reason: "Fictional competing booking",
      }),
    ).status,
    "rejected",
  );
  const withdrawal = hallRequestViewSchema.parse(
    await post("advisor", "/api/rooms/hall-requests", booking(hall.id, "15:00", "15:30"), 201),
  );
  assert.equal(
    hallRequestViewSchema.parse(
      await post("advisor", `/api/rooms/hall-requests/${withdrawal.id}/withdraw`, { revision: 1 }),
    ).status,
    "withdrawn",
  );
  passed("approval, competing conflict, required-reason rejection and owned withdrawal");
  await post(
    "coordinator",
    "/api/rooms/staff/blocks",
    {
      roomId: hall.id,
      startsAt: first.startsAt,
      endsAt: first.endsAt,
      reason: "Fictional verification closure",
      requestKey: randomUUID(),
    },
    201,
  );
  assert.equal((await RoomReservation.findById(approved.reservationId))!.status, "cancelled");
  assert.equal((await HallRequest.findById(first.id))!.status, "approved");
  assert(
    await Notification.exists({
      type: "rooms.reservation-cancelled",
      "source.entityId": approved.reservationId,
    }),
  );
  assert(
    await Notification.exists({
      type: "rooms.hall-request-submitted",
      actionUrl: `/room-management/hall-requests?request=${first.id}`,
    }),
  );
  passed("closure cancellation and notifications preserve the hall approval history");
  const pending = hallRequestViewSchema.parse(
    await post("advisor", "/api/rooms/hall-requests", booking(hall.id, "16:00", "16:30"), 201),
  );
  const current = roomSchema.parse(await call(`/api/rooms/${hall.id}`, { actor: "coordinator" }));
  await call(`/api/rooms/${hall.id}/permissions`, {
    actor: "coordinator",
    method: "PUT",
    body: { revision: current.revision, mode: "closed", hours: [] },
  });
  await post(
    "coordinator",
    `/api/rooms/hall-requests/${pending.id}/decision`,
    { revision: 1, decision: "approve" },
    409,
  );
  await post("coordinator", `/api/rooms/hall-requests/${pending.id}/decision`, {
    revision: 1,
    decision: "reject",
    reason: "Fictional closed permissions",
  });
  await call(`/api/rooms/${hall.id}/permissions`, {
    actor: "coordinator",
    method: "PUT",
    body: { revision: current.revision + 1, mode: "all-free", hours: [] },
  });
  passed("approval revalidates changed permissions without reserving space");
  for (const actor of ["advising", "advisor"]) {
    const reservation = reservationSchema.parse(
      await post(actor, "/api/rooms/reservations", booking(room.id, "12:00", "12:30"), 201),
    );
    await post(
      actor === "advising" ? "normal" : "peer",
      `/api/rooms/reservations/${reservation.id}/cancel`,
      {},
      404,
    );
    assert.equal(
      reservationSchema.parse(
        await post(actor, `/api/rooms/reservations/${reservation.id}/cancel`, {}),
      ).status,
      "cancelled",
    );
    const restored = roomAvailabilitySchema.parse(
      await call(`/api/rooms/availability?date=${date}&durationMinutes=30&attendance=5`, { actor }),
    );
    const target = booking(room.id, "12:00", "12:30");
    assert(
      restored.items
        .find((item) => item.id === room.id)
        ?.intervals.some(
          (interval) => interval.startsAt <= target.startsAt && interval.endsAt >= target.endsAt,
        ),
    );
  }
  passed(
    "advising students and advisors book/cancel ordinary rooms with ownership and restored availability",
  );
  const ordinary = roomSchema.parse(
    await call(`/api/rooms/${room.id}`, { actor: "administrator" }),
  );
  await call(`/api/rooms/${room.id}/permissions`, {
    actor: "administrator",
    method: "PUT",
    body: {
      revision: ordinary.revision,
      mode: "selected-weekly",
      hours: [{ day: day.day, startTime: "14:00", endTime: "18:00" }],
    },
  });
  await post("advising", "/api/rooms/reservations", booking(room.id, "12:00", "12:30"), 409);
  await call("/api/rooms/staff/reservations", { actor: "normal", expected: 403 });
  await call("/api/rooms/staff/reservations", { actor: "administrator" });
  await call(`/api/rooms/${room.id}/permissions`, {
    actor: "administrator",
    method: "PUT",
    body: { revision: ordinary.revision + 1, mode: "all-free", hours: [] },
  });
  passed(
    "administrator weekly permissions constrain bookings and staff reservation access excludes students",
  );
  const club = clubSchema.parse(
    await post(
      "administrator",
      "/api/clubs",
      { name: "Verification Robotics Club", description: "Disposable club-head workflow fixture" },
      201,
    ),
  );
  const assignedClub = clubSchema.parse(
    await call(`/api/clubs/${club.id}/head`, {
      actor: "administrator",
      method: "PUT",
      body: { studentId: "64-90001" },
    }),
  );
  assert(assignedClub.clubHeadUserId);
  assert(
    z
      .array(clubSchema)
      .parse(await call("/api/clubs", { actor: "administrator" }))
      .some((item) => item.id === club.id),
  );
  const studentSession = z
    .object({ user: z.object({ clubHead: z.object({ clubId: z.string() }) }) })
    .parse(await call("/api/accounts/session", { actor: "clubhead" }));
  assert.equal(studentSession.user.clubHead.clubId, club.id);
  const savedPolicy = bookingPolicySchema.parse(
    await call("/api/rooms/policy", { actor: "coordinator" }),
  );
  const policyFields = {
    incrementMinutes: savedPolicy.incrementMinutes,
    maxDurationMinutes: savedPolicy.maxDurationMinutes,
    advanceDays: savedPolicy.advanceDays,
    maxUpcomingBookings: 1,
  };
  const limitedPolicy = bookingPolicySchema.parse(
    await call("/api/rooms/policy", {
      actor: "coordinator",
      method: "PUT",
      body: { ...policyFields, revision: savedPolicy.revision },
    }),
  );
  const clubRequest = hallRequestViewSchema.parse(
    await post("clubhead", "/api/rooms/hall-requests", booking(hall.id, "16:30", "17:00"), 201),
  );
  await post("clubhead", "/api/rooms/reservations", booking(room.id, "17:00", "17:30"), 409);
  const clubApproval = hallRequestViewSchema.parse(
    await post("coordinator", `/api/rooms/hall-requests/${clubRequest.id}/decision`, {
      revision: 1,
      decision: "approve",
    }),
  );
  assert.equal(clubApproval.status, "approved");
  assert(clubApproval.reservationId);
  await post("clubhead", "/api/rooms/reservations", booking(room.id, "17:00", "17:30"), 409);
  await post("clubhead", `/api/rooms/reservations/${clubApproval.reservationId}/cancel`, {});
  const afterCancel = reservationSchema.parse(
    await post("clubhead", "/api/rooms/reservations", booking(room.id, "17:00", "17:30"), 201),
  );
  await post("clubhead", `/api/rooms/reservations/${afterCancel.id}/cancel`, {});
  await post("clubhead", "/api/rooms/reservations", booking(room.id, "12:00", "15:00"), 400);
  await post("clubhead", "/api/rooms/reservations", booking(room.id, "12:05", "12:35"), 400);
  await post(
    "clubhead",
    "/api/rooms/reservations",
    { ...booking(room.id, "17:00", "17:30"), attendance: 31 },
    409,
  );
  await call("/api/rooms/policy", {
    actor: "administrator",
    method: "PUT",
    body: {
      ...policyFields,
      maxUpcomingBookings: savedPolicy.maxUpcomingBookings,
      revision: limitedPolicy.revision,
    },
  });
  passed(
    "administrator club creation/list/assignment, club-head approval, shared pending/confirmed limits, cancellation release, duration/increment/capacity enforcement",
  );
  const closedRequest = hallRequestViewSchema.parse(
    await post("clubhead", "/api/rooms/hall-requests", booking(hall.id, "17:00", "17:30"), 201),
  );
  const closure = roomBlockSchema.parse(
    await post(
      "coordinator",
      "/api/rooms/staff/blocks",
      {
        roomId: hall.id,
        startsAt: closedRequest.startsAt,
        endsAt: closedRequest.endsAt,
        reason: "Verification maintenance",
        requestKey: randomUUID(),
      },
      201,
    ),
  );
  await post(
    "coordinator",
    `/api/rooms/hall-requests/${closedRequest.id}/decision`,
    { revision: 1, decision: "approve" },
    409,
  );
  await post("coordinator", `/api/rooms/staff/blocks/${closure.id}/remove`, {
    reason: "Verification maintenance complete",
  });
  const restoredApproval = hallRequestViewSchema.parse(
    await post("coordinator", `/api/rooms/hall-requests/${closedRequest.id}/decision`, {
      revision: 1,
      decision: "approve",
    }),
  );
  assert.equal(restoredApproval.status, "approved");
  await post("clubhead", `/api/rooms/reservations/${restoredApproval.reservationId}/cancel`, {});
  passed(
    "dated closure blocks pending approval; reasoned removal restores approval without duplicating reservations",
  );
  if (serve)
    await post("advisor", "/api/rooms/hall-requests", booking(hall.id, "15:00", "15:30"), 201);
  await mkdir(".temp", { recursive: true });
  await writeFile(
    ".temp/room-verification.json",
    JSON.stringify(
      {
        recordedAt: new Date().toISOString(),
        databaseName,
        api,
        origin,
        date,
        hallId: hall.id,
        roomId: room.id,
        checks,
        accounts: accounts.map(({ key, email }) => ({ key, email })),
      },
      null,
      2,
    ),
  );
  console.log(
    `Verified ${checks.length} authenticated workflow groups. Report: .temp/room-verification.json`,
  );
  if (serve) {
    await mkdir("apps/web/.temp", { recursive: true });
    await writeFile(
      "apps/web/.temp/room-verification.config.mts",
      'import { mergeConfig } from "vite";\nimport base from "../vite.config.ts";\nexport default mergeConfig(base, { server: { port: 4185, strictPort: true, proxy: { "/api": "http://127.0.0.1:4180" } } });\n',
    );
    console.log(
      `Disposable API ready at ${api}; start Vite with --config .temp/room-verification.config.mts. Press Ctrl+C to stop.`,
    );
    await new Promise<void>((resolve) => {
      process.once("SIGINT", resolve);
      process.once("SIGTERM", resolve);
    });
  }
} finally {
  if (server?.listening)
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  await mongoose.disconnect();
  await mongo.stop();
  console.log(`Disposed verification database ${databaseName}.`);
}
