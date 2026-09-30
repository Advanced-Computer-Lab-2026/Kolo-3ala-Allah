import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuth, type Auth } from "./auth.js";
import { findTaggedDemoUser } from "./demo-users.js";
import { provisionDemoSystem } from "./demo-system.js";
import { StudentProfile } from "../domains/accounts/model.js";
import { getOwnProfile, getAllStudents } from "../domains/accounts/service.js";
import { roles } from "../domains/accounts/contract.js";
import { Notification } from "../domains/notifications/model.js";
import { createNotificationService, notifications } from "../domains/notifications/service.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)("complete demo initialization", () => {
  const databaseName = `chronos_demo_test_${randomUUID().replaceAll("-", "")}`;
  let auth: Auth;
  beforeAll(async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "chronos-demo-integration-test-secret-at-least-32-characters");
    await mongoose.connect(process.env.MONGODB_TEST_URI!, {
      dbName: databaseName,
      serverSelectionTimeoutMS: 5000,
    });
    auth = createAuth(mongoose.connection, async () => {});
    await Promise.all([StudentProfile.init(), Notification.init()]);
  });
  beforeEach(async () => {
    const collections = await mongoose.connection.db!.collections();
    for (const collection of collections) await collection.deleteMany({});
  });
  afterAll(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        if (
          mongoose.connection.name !== databaseName ||
          !/^chronos_demo_test_[a-f\d]{32}$/.test(mongoose.connection.name)
        )
          throw new Error("Refusing to remove a non-test database.");
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
      vi.unstubAllEnvs();
    }
  });

  it("initializes profiles and own inboxes for all five roles", async () => {
    await provisionDemoSystem(auth, "create", "DemoPassword123!");
    const inbox = createNotificationService();
    for (const role of roles) {
      const user = await findTaggedDemoUser(auth, role);
      expect(user).not.toBeNull();
      const profile = await getOwnProfile({ ...user!, role });
      expect(profile.role).toBe(role);
      expect(await inbox.countOwnUnread(user!.id)).toBe(1);
      if (role.endsWith("student")) {
        expect(profile.student?.studentId).toMatch(/^64-1000[12]$/);
        expect(profile.student?.schedule.status).toBe(
          role === "normal-student" ? "not-assigned" : "not-started",
        );
        if (role === "advising-student")
          expect(profile.student?.assignedAdvisor?.email).toBe("chronos.advisor@guc.edu.eg");
      } else expect(profile.student).toBeNull();
    }
    expect(await StudentProfile.countDocuments()).toBe(2);
    expect(await Notification.countDocuments()).toBe(5);
  });

  it("searches GUC students in the provisioned roster by ID, name, or email", async () => {
    await provisionDemoSystem(auth, "create", "DemoPassword123!");
    const all = await getAllStudents();
    expect(all).toHaveLength(2);

    const byId = await getAllStudents({ search: "64-10001" });
    expect(byId).toHaveLength(1);
    expect(byId[0]?.studentType).toBe("normal-student");

    const byEmail = await getAllStudents({ search: "chronos.advising-student@student.guc.edu.eg" });
    expect(byEmail).toHaveLength(1);
    expect(byEmail[0]?.studentType).toBe("advising-student");

    const byName = await getAllStudents({ search: "Omar Ahmed" });
    expect(byName).toHaveLength(1);
    expect(byName[0]?.studentType).toBe("normal-student");
    expect(byName[0]?.fullName).toBe("Omar Ahmed");

    const bySalah = await getAllStudents({ search: "Salah" });
    expect(bySalah).toHaveLength(1);
    expect(bySalah[0]?.studentType).toBe("advising-student");
    expect(bySalah[0]?.fullName).toBe("Mohamed Salah");

    const noMatch = await getAllStudents({ search: "unknown.user" });
    expect(noMatch).toEqual([]);
  });

  it("updates names of existing tagged demo students if names in database were outdated", async () => {
    await provisionDemoSystem(auth, "create", "DemoPassword123!");
    await mongoose.connection
      .db!.collection("user")
      .updateOne(
        { email: "chronos.normal-student@student.guc.edu.eg" },
        { $set: { name: "Chronos normal student" } },
      );
    await mongoose.connection
      .db!.collection("user")
      .updateOne(
        { email: "chronos.advising-student@student.guc.edu.eg" },
        { $set: { name: "Chronos advising student" } },
      );

    const outdatedRoster = await getAllStudents();
    expect(outdatedRoster.map((s) => s.fullName)).toContain("Chronos normal student");

    await provisionDemoSystem(auth, "create", "DemoPassword123!");

    const updatedRoster = await getAllStudents();
    const normal = updatedRoster.find((s) => s.studentType === "normal-student");
    const advising = updatedRoster.find((s) => s.studentType === "advising-student");
    expect(normal?.fullName).toBe("Omar Ahmed");
    expect(advising?.fullName).toBe("Mohamed Salah");
  });

  it("reruns without changing passwords, academic records, or read notifications", async () => {
    await provisionDemoSystem(auth, "create", "DemoPassword123!");
    const user = (await findTaggedDemoUser(auth, "normal-student"))!;
    const credentials = await mongoose.connection.db!.collection("account").find().toArray();
    await StudentProfile.updateOne({ userId: user.id }, { $set: { major: "DMET" } });
    const welcome = (await Notification.findOne({ recipientUserId: user.id }))!;
    await createNotificationService().markOwnRead(user.id, welcome.id);
    const readAt = (await Notification.findById(welcome.id))!.readAt;

    await provisionDemoSystem(auth, "create", "DifferentPassword123!");

    expect(await mongoose.connection.db!.collection("user").countDocuments()).toBe(5);
    expect(await mongoose.connection.db!.collection("account").find().toArray()).toEqual(
      credentials,
    );
    expect(await StudentProfile.countDocuments()).toBe(2);
    expect((await StudentProfile.findOne({ userId: user.id }))?.major).toBe("DMET");
    expect(await Notification.countDocuments()).toBe(5);
    expect((await Notification.findById(welcome.id))?.readAt).toEqual(readAt);
  });

  it("preserves untagged users and unrelated academic records and notifications during cleanup", async () => {
    const context = await auth.$context;
    const realAdvisor = await context.internalAdapter.createUser(
      { email: "chronos.advisor@guc.edu.eg", name: "Real Advisor", role: "advisor", active: true },
      { method: "admin" },
    );
    const realStudent = await context.internalAdapter.createUser(
      {
        email: "real.student@student.guc.edu.eg",
        name: "Real Student",
        role: "normal-student",
        active: true,
      },
      { method: "admin" },
    );
    await StudentProfile.create({
      userId: realStudent.id,
      studentId: "64-99999",
      faculty: "MET",
      major: "CS",
      currentSemester: 7,
      academicStanding: "good-academic-standing",
    });
    await notifications.publish({
      eventId: "unrelated-event",
      recipientUserId: realStudent.id,
      type: "account.updated",
      title: "Real update",
      body: "Keep this notification.",
      occurredAt: new Date().toISOString(),
    });

    await provisionDemoSystem(auth, "create", "DemoPassword123!");
    expect(await Notification.countDocuments()).toBe(5);
    const advising = (await findTaggedDemoUser(auth, "advising-student"))!;
    expect(
      (await getOwnProfile({ ...advising, role: "advising-student" })).student?.assignedAdvisor,
    ).toBeNull();
    await provisionDemoSystem(auth, "delete");
    await provisionDemoSystem(auth, "delete");

    expect(await mongoose.connection.db!.collection("user").countDocuments()).toBe(2);
    expect(
      await mongoose.connection.db!.collection("user").findOne({ email: realAdvisor.email }),
    ).not.toBeNull();
    expect(await StudentProfile.countDocuments()).toBe(1);
    expect((await StudentProfile.findOne({ userId: realStudent.id }))?.currentSemester).toBe(7);
    expect(await Notification.countDocuments()).toBe(1);
    expect((await Notification.findOne())?.eventId).toBe("unrelated-event");
  });

  it("refuses production initialization before creating records", async () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await expect(provisionDemoSystem(auth, "create", "DemoPassword123!")).rejects.toThrow(
        "cannot run in production",
      );
      expect(await mongoose.connection.db!.collection("user").countDocuments()).toBe(0);
    } finally {
      if (original === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = original;
    }
  });
});
