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
import { demoUsers, demoSeedTag } from "./demo-fixtures.js";
import {
  StudentSchedule,
  ScheduleWorkflow,
  StandardScheduleTemplate,
} from "../domains/schedules/model.js";
import { calendarService } from "../domains/schedules/calendar-service.js";
import { AcademicTerm } from "../domains/terms/model.js";
import { Course } from "../domains/courses/model.js";
import { CourseOffering } from "../domains/offerings/model.js";
import { weeklyScheduleSchema } from "../domains/schedules/calendar-contract.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "complete demo initialization",
  { timeout: 20000 },
  () => {
    const databaseName = `chronos_demo_test_${randomUUID().replaceAll("-", "")}`;
    let auth: Auth;
    beforeAll(async () => {
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.stubEnv(
        "BETTER_AUTH_SECRET",
        "chronos-demo-integration-test-secret-at-least-32-characters",
      );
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
        vi.restoreAllMocks();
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
            role === "normal-student" ? "schedule-assigned" : "ready-for-student-review",
          );
          if (role === "advising-student")
            expect(profile.student?.assignedAdvisor?.email).toBe("chronos.advisor@guc.edu.eg");
        } else expect(profile.student).toBeNull();
      }
      expect(await StudentProfile.countDocuments()).toBe(11);
      expect(await Notification.countDocuments()).toBe(demoUsers.length);
      expect(
        await mongoose.connection
          .db!.collection("user")
          .countDocuments({ role: "advising-student" }),
      ).toBe(10);
      expect(
        await mongoose.connection.db!.collection("user").countDocuments({ role: "advisor" }),
      ).toBe(5);
      expect(await Course.countDocuments({ courseType: "elective" })).toBe(10);
      expect(await Course.countDocuments()).toBe(75);
      expect(await AcademicTerm.countDocuments()).toBe(1);
      expect(await StudentSchedule.countDocuments()).toBe(10);
    });

    it("searches GUC students in the provisioned roster by ID, name, or email", async () => {
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const all = await getAllStudents();
      expect(all).toHaveLength(11);

      const byId = await getAllStudents({ search: "64-10001" });
      expect(byId).toHaveLength(1);
      expect(byId[0]?.studentType).toBe("normal-student");

      const byEmail = await getAllStudents({
        search: "chronos.advising-student@student.guc.edu.eg",
      });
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

      expect(await mongoose.connection.db!.collection("user").countDocuments()).toBe(
        demoUsers.length,
      );
      expect(await mongoose.connection.db!.collection("account").find().toArray()).toEqual(
        credentials,
      );
      expect(await StudentProfile.countDocuments()).toBe(11);
      expect((await StudentProfile.findOne({ userId: user.id }))?.major).toBe("DMET");
      expect(await Notification.countDocuments()).toBe(demoUsers.length);
      expect((await Notification.findById(welcome.id))?.readAt).toEqual(readAt);
    });

    it("preserves untagged users and unrelated academic records and notifications during cleanup", async () => {
      const context = await auth.$context;
      const realAdvisor = await context.internalAdapter.createUser(
        {
          email: "chronos.advisor@guc.edu.eg",
          name: "Real Advisor",
          role: "advisor",
          active: true,
        },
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
      expect(await Notification.countDocuments()).toBe(demoUsers.length);
      const advising = (await findTaggedDemoUser(auth, "advising-student"))!;
      expect(
        (await getOwnProfile({ ...advising, role: "advising-student" })).student?.assignedAdvisor
          ?.email,
      ).not.toBe(realAdvisor.email);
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

    it("exposes real weekly assignments and hides private, incomplete, reopened and stale drafts", async () => {
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const expected = [
        "available",
        "available",
        "not-released",
        "not-released",
        "no-schedule",
        "not-released",
        "available",
        "not-released",
        "available",
        "available",
      ];
      for (let index = 0; index < 10; index++) {
        const user = (await findTaggedDemoUser(
          auth,
          index === 0 ? "advising-student" : `advising-student-${index + 1}`,
        ))!;
        const result = await calendarService.getWeeklySchedule(
          { ...user, role: "advising-student" },
          user.id,
        );
        expect(weeklyScheduleSchema.safeParse(result).success).toBe(true);
        expect(result.availability).toBe(expected[index]);
        if (result.availability !== "available") expect(result.schedule).toBeNull();
      }
      const normal = (await findTaggedDemoUser(auth, "normal-student"))!;
      const result = await calendarService.getWeeklySchedule(
        { ...normal, role: "normal-student" },
        normal.id,
      );
      expect(result.schedule?.stage).toBe("processed");
      expect(result.schedule?.sessions).toHaveLength(14);
      expect(result.schedule?.daysOff).toContain(5);
      const advisor = (await findTaggedDemoUser(auth, "advisor-5"))!;
      const incomplete = (await findTaggedDemoUser(auth, "advising-student-3"))!;
      const draft = await calendarService.getWeeklySchedule(
        { ...advisor, role: "advisor" },
        incomplete.id,
      );
      expect(draft.schedule?.stage).toBe("draft");
      expect(draft.schedule?.blockingIssues.length).toBeGreaterThan(0);
      expect(await calendarService.listStudents({ ...advisor, role: "advisor" })).toHaveLength(10);
      await expect(
        calendarService.getWeeklySchedule({ ...advisor, role: "advisor" }, normal.id),
      ).rejects.toMatchObject({ status: 403 });
    });

    it("preserves schedules, workflow history and exact assigned counts on initialization reruns", async () => {
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const before = await StudentSchedule.find().sort({ _id: 1 }).lean();
      const workflows = await ScheduleWorkflow.find().sort({ _id: 1 }).lean();
      await provisionDemoSystem(auth, "create", "AnotherPassword123!");
      expect(await StudentSchedule.find().sort({ _id: 1 }).lean()).toEqual(before);
      expect(await ScheduleWorkflow.find().sort({ _id: 1 }).lean()).toEqual(workflows);
      for (const offering of await CourseOffering.find().lean()) {
        for (const slot of offering.slots) {
          const count = before.filter(
            (record) =>
              record.academicTermId === offering.academicTermId &&
              record.assignments.some(
                (a) => a.courseCode === offering.courseCode && a.slotIds.includes(slot.id),
              ),
          ).length;
          expect(slot.assignedStudentCount).toBe(count);
          expect(slot.maximumCapacity - slot.assignedStudentCount).toBe(40 - count);
        }
      }
    });

    it("rolls back schedule, workflow, template, term assignment and capacity changes together", async () => {
      const failure = vi.spyOn(ScheduleWorkflow, "create").mockImplementationOnce(async () => {
        throw new Error("Simulated workflow failure");
      });
      try {
        await expect(provisionDemoSystem(auth, "create", "DemoPassword123!")).rejects.toThrow(
          "Simulated workflow failure",
        );
        expect(await StudentSchedule.countDocuments()).toBe(0);
        expect(await ScheduleWorkflow.countDocuments()).toBe(0);
        expect(await StandardScheduleTemplate.countDocuments()).toBe(0);
        expect(await StudentProfile.countDocuments({ currentAcademicTermId: { $ne: null } })).toBe(
          0,
        );
        expect(
          (await CourseOffering.find().lean())
            .flatMap((o) => o.slots)
            .every((s) => s.assignedStudentCount === 0),
        ).toBe(true);
      } finally {
        failure.mockRestore();
      }
    });

    it("cleans up its schedule fixtures while preserving unrelated records and referenced demo offerings", async () => {
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const demo = (await StudentSchedule.findOne({ seedTag: demoSeedTag }))!;
      const unrelated = await StudentSchedule.create({
        studentUserId: "unrelated-student",
        academicTermId: demo.academicTermId,
        kind: "advising",
        revision: 1,
        assignments: [demo.assignments[0]!.toObject()],
      });
      await provisionDemoSystem(auth, "delete");
      expect(await StudentSchedule.countDocuments()).toBe(1);
      expect(await StudentSchedule.findById(unrelated.id)).not.toBeNull();
      expect(await ScheduleWorkflow.countDocuments()).toBe(0);
      expect(await AcademicTerm.findById(unrelated.academicTermId)).not.toBeNull();
      expect(await Course.findOne({ code: unrelated.assignments[0]!.courseCode })).not.toBeNull();
      const offerings = await CourseOffering.find({
        academicTermId: unrelated.academicTermId,
      }).lean();
      expect(offerings).toHaveLength(7);
      expect(offerings.flatMap((o) => o.slots).some((s) => s.assignedStudentCount === 1)).toBe(
        true,
      );
      for (const offering of offerings)
        expect(await Course.findOne({ code: offering.courseCode })).not.toBeNull();
    });

    it("preserves foreign term references and stable IDs when an untagged demo email is occupied", async () => {
      const context = await auth.$context;
      const real = await context.internalAdapter.createUser(
        {
          email: "chronos.normal-student@student.guc.edu.eg",
          name: "Real Student",
          role: "normal-student",
          active: true,
        },
        { method: "admin" },
      );
      await StudentProfile.create({
        userId: real.id,
        studentId: "64-10001",
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: "good-academic-standing",
        currentAcademicTermId: "foreign-term",
      });
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const advising = (await findTaggedDemoUser(auth, "advising-student"))!;
      expect((await StudentProfile.findOne({ userId: advising.id }))?.studentId).toBe("64-10002");
      await provisionDemoSystem(auth, "delete");
      expect((await StudentProfile.findOne({ userId: real.id }))?.currentAcademicTermId).toBe(
        "foreign-term",
      );
      expect(await mongoose.connection.db!.collection("user").countDocuments()).toBe(1);
    });

    it("retains terms used by unrelated offerings and the prerequisite chain of real courses", async () => {
      await provisionDemoSystem(auth, "create", "DemoPassword123!");
      const term = (await AcademicTerm.findOne())!;
      await Course.create({
        code: "REAL 900",
        name: "Real Course",
        courseType: "core",
        faculty: "MET",
        majors: ["CS"],
        recommendedSemesters: [9],
        offeringSeasons: ["winter"],
        prerequisites: ["CSEN 301"],
      });
      await CourseOffering.create({
        academicTermId: term.id,
        courseCode: "REAL 900",
        published: false,
      });
      await provisionDemoSystem(auth, "delete");
      expect(await AcademicTerm.findById(term.id)).not.toBeNull();
      for (const code of ["REAL 900", "CSEN 301", "CSEN 202", "CSEN 102"])
        expect(await Course.findOne({ code })).not.toBeNull();
      expect(await CourseOffering.findOne({ courseCode: "REAL 900" })).not.toBeNull();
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
  },
);
