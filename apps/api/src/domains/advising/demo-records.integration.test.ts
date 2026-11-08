import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuth, type Auth } from "../../infrastructure/auth.js";
import { provisionDemoUsers } from "../../infrastructure/demo-users.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { provisionDemoProfiles } from "../accounts/demo-profiles.js";
import { provisionDemoCourses } from "../courses/demo-courses.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { getMandatoryCourseCandidates, filterAdvisingStudents } from "./service.js";
import { getRetainedAdvisingCourseCodes, provisionDemoAdvisingRecords } from "./demo-records.js";
import { AcademicCourseRecord, MandatoryCourseRemovalRequest } from "./model.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "tagged advising demo records with MongoDB",
  { timeout: 30000 },
  () => {
    const databaseName = `chronos_advising_demo_${randomUUID().replaceAll("-", "")}`;
    let auth: Auth;

    beforeAll(async () => {
      vi.stubEnv("BETTER_AUTH_SECRET", "chronos-advising-demo-test-secret-at-least-32-characters");
      const testUri = new URL(process.env.MONGODB_TEST_URI!);
      testUri.pathname = `/${databaseName}`;
      await mongoose.connect(testUri.toString());
      auth = createAuth(mongoose.connection, async () => {});
      await Promise.all([AcademicCourseRecord.init(), MandatoryCourseRemovalRequest.init()]);
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_advising_demo_[a-f\d]{32}$/.test(mongoose.connection.name)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
        vi.unstubAllEnvs();
      }
    });

    it("seeds isolated candidates and requests idempotently and preserves unrelated records", async () => {
      await provisionDemoUsers(auth, "create", "DemoPassword123!");
      await provisionDemoProfiles(auth, "create");
      await provisionDemoCourses("create");
      await provisionDemoAdvisingRecords(auth, "create");

      const users = new Map(
        (await getTaggedDemoUsers(auth)).map(({ fixture, user }) => [fixture.key, user]),
      );
      const primary = users.get("advising-student")!;
      const unattended = users.get("advising-student-2")!;
      const removed = users.get("advising-student-3")!;
      const empty = users.get("advising-student-4")!;

      const primaryCandidates = await getMandatoryCourseCandidates(primary.id);
      expect(primaryCandidates?.candidates).toEqual([
        expect.objectContaining({
          courseCode: "CSEN 401",
          sourceStatuses: ["failed"],
          latestAcademicTermLabel: "Demo historical attempt 2",
          mandatory: true,
        }),
      ]);
      expect((await getMandatoryCourseCandidates(unattended.id))?.candidates).toEqual([
        expect.objectContaining({ courseCode: "MATH 401", sourceStatuses: ["unattended"] }),
      ]);
      expect((await getMandatoryCourseCandidates(removed.id))?.candidates).toEqual([]);
      expect((await getMandatoryCourseCandidates(empty.id))?.candidates).toEqual([]);

      const pending = await filterAdvisingStudents({
        pendingRequestType: "mandatory-course-removal",
      });
      expect(pending.map((student) => student.id).sort()).toEqual(
        [primary.id, unattended.id].sort(),
      );
      expect(await MandatoryCourseRemovalRequest.countDocuments({ seedTag: demoSeedTag })).toBe(3);
      expect(await AcademicCourseRecord.countDocuments({ seedTag: demoSeedTag })).toBe(5);

      const editedRecord = await AcademicCourseRecord.findOneAndUpdate(
        { seedTag: demoSeedTag, demoRecordKey: "primary-csen401-failed-2" },
        { $set: { grade: "Edited by demo user" } },
        { returnDocument: "after" },
      );
      const editedRequest = await MandatoryCourseRemovalRequest.findOneAndUpdate(
        { seedTag: demoSeedTag, demoRecordKey: "primary-csen401-pending-removal" },
        { $set: { reason: "Edited by demo user." } },
        { returnDocument: "after" },
      );
      const unrelatedRecord = await AcademicCourseRecord.create({
        studentUserId: "unrelated-student",
        courseCode: "CSEN 401",
        status: "failed",
        seedTag: null,
      });
      const unrelatedRequest = await MandatoryCourseRemovalRequest.create({
        studentUserId: "unrelated-student",
        courseCode: "MATH 401",
        status: "pending",
        seedTag: null,
      });

      await provisionDemoAdvisingRecords(auth, "create");
      expect(await AcademicCourseRecord.countDocuments({ seedTag: demoSeedTag })).toBe(5);
      expect(await MandatoryCourseRemovalRequest.countDocuments({ seedTag: demoSeedTag })).toBe(3);
      expect((await AcademicCourseRecord.findById(editedRecord!._id))?.grade).toBe(
        "Edited by demo user",
      );
      expect((await MandatoryCourseRemovalRequest.findById(editedRequest!._id))?.reason).toBe(
        "Edited by demo user.",
      );

      await provisionDemoAdvisingRecords(auth, "delete");
      await provisionDemoAdvisingRecords(auth, "delete");
      expect(await AcademicCourseRecord.countDocuments({ seedTag: demoSeedTag })).toBe(0);
      expect(await MandatoryCourseRemovalRequest.countDocuments({ seedTag: demoSeedTag })).toBe(0);
      expect(await AcademicCourseRecord.findById(unrelatedRecord.id)).toBeTruthy();
      expect(await MandatoryCourseRemovalRequest.findById(unrelatedRequest.id)).toBeTruthy();
      expect(await getRetainedAdvisingCourseCodes()).toEqual(["CSEN 401", "MATH 401"]);
    });
  },
);
