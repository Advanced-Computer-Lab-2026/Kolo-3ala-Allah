import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuth, type Auth } from "./auth.js";
import { demoEmail, demoUsers } from "./demo-fixtures.js";
import { comparisonDemoStudent } from "./demo-fixtures.js";
import { getTaggedDemoUsers } from "./demo-users.js";
import { provisionDemoSystem } from "./demo-system.js";
import { CourseOffering } from "../domains/offerings/model.js";
import { StudentProfile } from "../domains/accounts/model.js";
import { StudentSchedule, ScheduleWorkflow } from "../domains/schedules/model.js";
import { SlotChangeRequest } from "../domains/requests/model.js";
import { calendarService } from "../domains/schedules/calendar-service.js";
import { requestsService } from "../domains/requests/service.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "standard demo initializer comparison fixtures",
  { timeout: 30000 },
  () => {
    const dbName = `chronos_comparison_demo_test_${randomUUID().replaceAll("-", "")}`;
    const password = "ContributorLocalTest123!";
    const offeringState = async () =>
      (await CourseOffering.find().sort({ _id: 1 }).lean()).map((offering) => ({
        id: offering._id.toString(),
        revision: offering.revision,
        slots: offering.slots,
        published: offering.published,
      }));
    let auth: Auth;
    let submittedRequestId: string;
    beforeAll(async () => {
      vi.stubEnv("BETTER_AUTH_SECRET", "isolated-comparison-demo-secret-at-least-32-characters");
      await mongoose.connect(process.env.MONGODB_TEST_URI!, { dbName });
      auth = createAuth(mongoose.connection, async () => {});
    });
    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== dbName ||
            !/^chronos_comparison_demo_test_[a-f\d]{32}$/.test(dbName)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
        vi.unstubAllEnvs();
      }
    });
    it("provisions a contributor's own account, real login, review-ready schedule and staff comparison from a fresh database", async () => {
      vi.stubEnv("NODE_ENV", "development");
      try {
        await provisionDemoSystem(auth, "create", password);
        const [student] = await getTaggedDemoUsers(auth, [comparisonDemoStudent]);
        expect(student).toBeDefined();
        const login = await auth.api.signInEmail({
          body: { email: demoEmail(comparisonDemoStudent), password },
        });
        expect(login.user.id).toBe(student!.user.id);
        const profile = await StudentProfile.findOne({ userId: student!.user.id }).lean();
        expect(profile).toMatchObject({ studentId: "64-10012", enrollmentStatus: "active" });
        const caller = { ...student!.user, role: "advising-student" as const };
        const weekly = await calendarService.getWeeklySchedule(caller, caller.id);
        expect(weekly).toMatchObject({
          availability: "available",
          schedule: {
            stage: "review-ready",
            blockingIssues: [],
            workflow: { status: "ready-for-student-review" },
          },
        });
        expect(weekly.schedule!.sessions).toHaveLength(14);
        const slot = weekly.schedule!.sessions.find(
          (s) => s.courseCode === "CSEN 501" && s.component === "lab",
        )!;
        expect(await SlotChangeRequest.countDocuments({ requester: profile!._id })).toBe(3);
        const seededLabRequest = await SlotChangeRequest.findOne({
          requester: profile!._id,
          "currentSlot.id": slot.id,
          status: "Pending",
        });
        expect(seededLabRequest).not.toBeNull();
        await requestsService.withdrawSlotChangeRequest(caller, seededLabRequest!._id.toString());
        const request = await requestsService.createSlotChangeRequest(caller, {
          courseCode: slot.courseCode,
          componentType: slot.component,
          currentSlotId: slot.id,
        });
        submittedRequestId = request.id;
        const samples = await SlotChangeRequest.find({ requester: profile!._id }).lean();
        const lecture = samples.find((r) => r.componentType === "lecture")!;
        const staff = await getTaggedDemoUsers(
          auth,
          demoUsers.filter((f) => ["advisor", "coordinator"].includes(f.key)),
        );
        expect(profile!.assignedAdvisorId).toBe(
          staff.find((s) => s.fixture.key === "advisor")!.user.id,
        );
        for (const actor of staff) {
          const comparison = await requestsService.getSlotChangeComparison(
            { ...actor.user, role: actor.fixture.role },
            request.id,
          );
          const clashing = await requestsService.getSlotChangeComparison(
            { ...actor.user, role: actor.fixture.role },
            lecture._id.toString(),
          );
          expect(clashing.alternatives.find((g) => g.groupNumber === "2")).toMatchObject({
            usable: false,
            hasCapacity: true,
            hasClashes: true,
          });
          expect(comparison.alternatives.find((g) => g.groupNumber === "2")).toMatchObject({
            usable: true,
            hasCapacity: true,
            hasClashes: false,
          });
        }
      } finally {
        vi.stubEnv("NODE_ENV", "test");
      }
    });
    it("preserves the account password, existing schedule, release history and requests on reruns", async () => {
      const [student] = await getTaggedDemoUsers(auth, [comparisonDemoStudent]);
      const filter = { studentUserId: student!.user.id };
      const before = JSON.stringify([
        await StudentSchedule.findOne(filter).lean(),
        await ScheduleWorkflow.findOne(filter).lean(),
        await SlotChangeRequest.findById(submittedRequestId).lean(),
      ]);
      const beforeOfferings = JSON.stringify(await offeringState());
      const beforeRequests = JSON.stringify(await SlotChangeRequest.find().sort({ _id: 1 }).lean());
      await provisionDemoSystem(auth, "create", "DifferentUnusedPassword123!");
      expect(JSON.stringify(await SlotChangeRequest.find().sort({ _id: 1 }).lean())).toBe(
        beforeRequests,
      );
      expect(JSON.stringify(await offeringState())).toBe(beforeOfferings);
      expect(
        JSON.stringify([
          await StudentSchedule.findOne(filter).lean(),
          await ScheduleWorkflow.findOne(filter).lean(),
          await SlotChangeRequest.findById(submittedRequestId).lean(),
        ]),
      ).toBe(before);
      const login = await auth.api.signInEmail({
        body: { email: demoEmail(comparisonDemoStudent), password },
      });
      expect(login.user.id).toBe(student!.user.id);
    });
    it("preserves edited schedules and historical requests without silently repairing them", async () => {
      const [student] = await getTaggedDemoUsers(auth, [comparisonDemoStudent]);
      await StudentSchedule.updateOne(
        { studentUserId: student!.user.id },
        { $inc: { revision: 1 } },
      );
      await SlotChangeRequest.updateOne(
        { _id: submittedRequestId },
        { $set: { status: "Withdrawn" } },
      );
      const snapshot = async () =>
        JSON.stringify([
          await StudentSchedule.findOne({ studentUserId: student!.user.id }).lean(),
          await ScheduleWorkflow.findOne({ studentUserId: student!.user.id }).lean(),
          await SlotChangeRequest.find().sort({ _id: 1 }).lean(),
        ]);
      const before = await snapshot();
      await provisionDemoSystem(auth, "create", password);
      expect(await snapshot()).toBe(before);
    });
    it("rejects production provisioning", async () => {
      vi.stubEnv("NODE_ENV", "production");
      try {
        await expect(provisionDemoSystem(auth, "create", password)).rejects.toThrow("production");
      } finally {
        vi.stubEnv("NODE_ENV", "test");
      }
    });
    it("includes Salma in standard tagged demo cleanup", async () => {
      await provisionDemoSystem(auth, "delete");
      expect(await getTaggedDemoUsers(auth, [comparisonDemoStudent])).toEqual([]);
      expect(await StudentProfile.findOne({ studentId: "64-10012" }).lean()).toBeNull();
    });
  },
);
