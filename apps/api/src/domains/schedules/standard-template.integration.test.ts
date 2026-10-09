import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { courseService } from "../courses/service.js";
import { termService } from "../terms/service.js";
import { createOffering } from "../offerings/service.js";
import { StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { updateStandardScheduleTemplate } from "./standard-template-service.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "REQ-29 template transactions with MongoDB",
  { timeout: 30000 },
  () => {
    const databaseName = `chronos_template_test_${randomUUID().replaceAll("-", "")}`;
    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5000,
      });
      await StandardScheduleTemplate.init();
      await StudentSchedule.init();
    });
    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_template_test_[a-f\d]{32}$/.test(mongoose.connection.name)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });
    let nextYear = 2100;
    async function fixture() {
      const year = nextYear++;
      const term = await termService.createTerm({
        name: "Winter",
        academicYear: `${year}/${year + 1}`,
        season: "winter",
        startsAt: "2026-01-01T00:00:00Z",
        endsAt: "2026-04-30T00:00:00Z",
        teachingStartsAt: "2026-01-10T00:00:00Z",
        teachingEndsAt: "2026-04-20T00:00:00Z",
        advisingDeadline: "2026-01-05T00:00:00Z",
        swapDeadline: "2026-01-20T00:00:00Z",
      });
      const code = `TPL-${randomUUID().slice(0, 8)}`;
      await courseService.createCourse({
        code,
        name: "Template course",
        creditHours: 3,
        courseType: "core",
        faculty: "MET",
        majors: ["CS"],
        recommendedSemesters: [6],
        offeringSeasons: ["winter"],
        prerequisites: [],
        requiredSessions: { lecture: 1, tutorial: 0, lab: 0 },
      });
      await createOffering({
        academicTermId: term.id,
        courseCode: code,
        instructors: ["Dr. Template"],
        eligibleGroups: [{ major: "CS", semester: 6 }],
        published: true,
        slots: [1, 2].map((group) => ({
          component: "lecture",
          groupNumber: String(group),
          day: group,
          startTime: "08:30",
          endTime: "10:00",
          room: `C${group}`,
          maximumCapacity: 100,
        })),
      });
      const key = { academicTermId: term.id, major: "CS", semester: 6, groupNumber: "2" };
      const assignments = [{ courseCode: code, offeringRevision: 1, slotIds: ["lecture-1-1"] }];
      const template = await StandardScheduleTemplate.create({
        ...key,
        assignments,
        published: true,
      });
      const update = {
        ...key,
        expectedUpdatedAt: template.updatedAt.toISOString(),
        assignments: [{ ...assignments[0]!, slotIds: ["lecture-2-1"] }],
      };
      return { template, update, assignments };
    }
    it("rejects one of two competing saves without losing the first edit", async () => {
      const { template, update } = await fixture();
      const results = await Promise.allSettled([
        updateStandardScheduleTemplate(update),
        updateStandardScheduleTemplate({ ...update, assignments: template.assignments }),
      ]);
      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      const failure = results.find((result) => result.status === "rejected");
      expect(failure).toMatchObject({ status: "rejected", reason: { status: 409 } });
      const winner = results.find((result) => result.status === "fulfilled");
      const persisted = await StandardScheduleTemplate.findById(template._id).lean();
      if (winner?.status === "fulfilled")
        expect(persisted?.assignments).toEqual(winner.value?.assignments);
    });
    it("rolls back invalid assignments without changing publication or timestamps", async () => {
      const { template, update } = await fixture();
      await expect(
        updateStandardScheduleTemplate({
          ...update,
          assignments: [{ ...update.assignments[0]!, slotIds: ["missing"] }],
        }),
      ).rejects.toMatchObject({ status: 400 });
      const persisted = await StandardScheduleTemplate.findById(template._id).lean();
      expect(persisted?.assignments).toEqual(template.toObject().assignments);
      expect(persisted?.updatedAt).toEqual(template.updatedAt);
      expect(persisted?.published).toBe(true);
    });
    it("changes only the template and leaves already assigned student schedules intact", async () => {
      const { template, update, assignments } = await fixture();
      const student = await StudentSchedule.create({
        studentUserId: randomUUID(),
        academicTermId: update.academicTermId,
        kind: "standard",
        revision: 1,
        standardTemplateId: template._id.toString(),
        groupNumber: "2",
        assignments,
      });
      const before = student.toObject();
      const result = await updateStandardScheduleTemplate(update);
      expect(result?.assignments).toEqual(update.assignments);
      expect(await StudentSchedule.findById(student._id).lean()).toEqual(before);
    });
  },
);
