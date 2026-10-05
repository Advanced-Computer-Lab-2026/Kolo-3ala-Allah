import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Course } from "../courses/model.js";
import { StandardScheduleTemplate } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { CourseOffering } from "./model.js";
import {
  OfferingHasAssignmentsError,
  OfferingScheduleConflictError,
  deleteOffering,
  deleteOfferingSlot,
  updateOffering,
} from "./service.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "course offering mutations with MongoDB",
  { timeout: 30000 },
  () => {
    const databaseName = `chronos_offering_test_${randomUUID().replaceAll("-", "")}`;

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5000,
      });
      await Promise.all([
        AcademicTerm.init(),
        Course.init(),
        CourseOffering.init(),
        StandardScheduleTemplate.init(),
      ]);
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_offering_test_[a-f\d]{32}$/.test(mongoose.connection.name)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });

    async function createTerm() {
      const term = await AcademicTerm.create({
        name: "Winter 2026",
        academicYear: `2026-${randomUUID()}`,
        season: "winter",
        startsAt: new Date("2026-01-01T00:00:00Z"),
        endsAt: new Date("2026-04-30T00:00:00Z"),
        teachingStartsAt: new Date("2026-01-10T00:00:00Z"),
        teachingEndsAt: new Date("2026-04-20T00:00:00Z"),
        advisingDeadline: new Date("2026-01-05T00:00:00Z"),
        swapDeadline: new Date("2026-01-20T00:00:00Z"),
      });
      return term._id.toString();
    }

    async function createCourse(code: string) {
      await Course.create({
        code,
        name: code,
        creditHours: 3,
        courseType: "core",
        faculty: "MET",
        majors: ["MET"],
        recommendedSemesters: [5],
        offeringSeasons: ["winter"],
        requiredSessions: { lecture: 1, tutorial: 0, lab: 0 },
      });
    }

    function slot(id: string, day: number, room: string, groupNumber = "1") {
      return {
        id,
        component: "lecture" as const,
        groupNumber,
        sessionNumber: 1,
        day,
        startTime: "10:00",
        endTime: "11:00",
        room,
        instructor: null,
        maximumCapacity: 30,
      };
    }

    async function createOffering(
      academicTermId: string,
      courseCode: string,
      slots: ReturnType<typeof slot>[],
    ) {
      await createCourse(courseCode);
      return CourseOffering.create({
        academicTermId,
        courseCode,
        revision: 1,
        published: true,
        instructors: ["Dr. Test"],
        eligibleGroups: [{ major: "MET", semester: 5 }],
        slots,
      });
    }

    it("serializes different offerings moving into the same room and time", async () => {
      const academicTermId = await createTerm();
      const first = await createOffering(academicTermId, "TEST-A", [
        slot("lecture-1-1", 1, "A101"),
      ]);
      const second = await createOffering(academicTermId, "TEST-B", [
        slot("lecture-1-1", 2, "B101"),
      ]);
      const destination = slot("lecture-1-1", 3, "SHARED");

      const outcomes = await Promise.allSettled([
        updateOffering(first._id.toString(), { expectedRevision: 1, slots: [destination] }),
        updateOffering(second._id.toString(), { expectedRevision: 1, slots: [destination] }),
      ]);

      expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
      const failures = outcomes.filter((outcome) => outcome.status === "rejected");
      expect(failures).toHaveLength(1);
      expect(failures[0]).toMatchObject({ reason: expect.any(OfferingScheduleConflictError) });

      const persisted = await CourseOffering.find({ academicTermId }).lean();
      expect(persisted).toHaveLength(2);
      expect(
        persisted.flatMap((offering) =>
          offering.slots.filter(
            (item) =>
              item.day === destination.day &&
              item.startTime === destination.startTime &&
              item.endTime === destination.endTime &&
              item.room === destination.room,
          ),
        ),
      ).toHaveLength(1);
    });

    async function createTemplateOnlyOffering() {
      const academicTermId = await createTerm();
      const courseCode = `TEST-${randomUUID()}`;
      const removable = slot("lecture-1-1", 1, "A101");
      const retained = slot("lecture-2-1", 2, "B101", "2");
      const offering = await createOffering(academicTermId, courseCode, [removable, retained]);
      const assignments = [{ courseCode, offeringRevision: 1, slotIds: [removable.id] }];
      const template = await StandardScheduleTemplate.create({
        academicTermId,
        major: "MET",
        semester: 5,
        groupNumber: "1",
        published: true,
        assignments,
      });
      return { offering, template, assignments, retained };
    }

    it("removes an unassigned slot referenced only by a template without changing the template", async () => {
      const { offering, template, assignments, retained } = await createTemplateOnlyOffering();

      const updated = await updateOffering(offering._id.toString(), {
        expectedRevision: 1,
        slots: [retained],
      });

      expect(updated).toMatchObject({ revision: 2, slots: [{ id: retained.id }] });
      const persistedOffering = await CourseOffering.findById(offering._id).lean();
      expect(persistedOffering?.slots.map((item) => item.id)).toEqual([retained.id]);
      const persistedTemplate = await StandardScheduleTemplate.findById(template._id).lean();
      expect(persistedTemplate?.assignments).toEqual(assignments);
    });

    it("unpublishes an offering referenced only by a template without changing the template", async () => {
      const { offering, template, assignments } = await createTemplateOnlyOffering();

      const updated = await updateOffering(offering._id.toString(), {
        expectedRevision: 1,
        published: false,
      });

      expect(updated).toMatchObject({ revision: 2, published: false });
      const persistedOffering = await CourseOffering.findById(offering._id).lean();
      expect(persistedOffering?.published).toBe(false);
      const persistedTemplate = await StandardScheduleTemplate.findById(template._id).lean();
      expect(persistedTemplate?.assignments).toEqual(assignments);
    });

    it("deletes an unassigned slot and then the offering", async () => {
      const academicTermId = await createTerm();
      const offering = await createOffering(academicTermId, "TEST-DELETE", [
        slot("lecture-1-1", 1, "A101"),
        slot("lecture-2-1", 2, "B101", "2"),
      ]);

      const updated = await deleteOfferingSlot(offering.id, "lecture-1-1");
      expect(updated).toMatchObject({
        revision: 2,
        slotCount: 1,
        slots: [{ id: "lecture-2-1", remainingCapacity: 30 }],
      });
      expect((await CourseOffering.findById(offering.id))?.slots.map((item) => item.id)).toEqual([
        "lecture-2-1",
      ]);

      await expect(deleteOffering(offering.id)).resolves.toBe(true);
      expect(await CourseOffering.findById(offering.id)).toBeNull();
    });

    it("rejects both deletion actions while students are assigned", async () => {
      const academicTermId = await createTerm();
      const offering = await createOffering(academicTermId, "TEST-ASSIGNED", [
        slot("lecture-1-1", 1, "A101"),
      ]);
      await CourseOffering.updateOne(
        { _id: offering._id, "slots.id": "lecture-1-1" },
        { $set: { "slots.$.assignedStudentCount": 1 } },
      );

      await expect(deleteOfferingSlot(offering.id, "lecture-1-1")).rejects.toBeInstanceOf(
        OfferingHasAssignmentsError,
      );
      await expect(deleteOffering(offering.id)).rejects.toBeInstanceOf(OfferingHasAssignmentsError);
      expect((await CourseOffering.findById(offering.id))?.slots[0]?.assignedStudentCount).toBe(1);
    });
  },
);
