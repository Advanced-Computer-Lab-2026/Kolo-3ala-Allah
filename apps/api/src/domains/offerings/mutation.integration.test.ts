import { randomUUID } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Course } from "../courses/model.js";
import {
  CourseCodeReferencedError,
  CourseReferencedError,
  courseService,
} from "../courses/service.js";
import { StandardScheduleTemplate } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { CourseOffering } from "./model.js";
import {
  OfferingHasAssignmentsError,
  InvalidOfferingError,
  OfferingScheduleConflictError,
  createOffering as createOfferingRecord,
  deleteOffering,
  deleteOfferingSlot,
  moveScheduleGroupSeats,
  updateOffering,
  withOfferingMutation,
} from "./service.js";

afterEach(() => vi.restoreAllMocks());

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
        component: "lecture" as "lecture" | "tutorial" | "lab",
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

    it("checks room conflicts before creating a term offering", async () => {
      const academicTermId = await createTerm();
      await createOffering(academicTermId, "TEST-CREATE-A", [slot("lecture-1-1", 1, "A101")]);
      await createCourse("TEST-CREATE-B");

      await expect(
        createOfferingRecord({
          academicTermId,
          courseCode: "TEST-CREATE-B",
          instructors: ["Dr. Test"],
          eligibleGroups: [{ major: "MET", semester: 5 }],
          published: false,
          slots: [
            {
              component: "lecture",
              groupNumber: "1",
              day: 1,
              startTime: "10:00",
              endTime: "11:00",
              room: "A101",
              maximumCapacity: 30,
            },
          ],
        }),
      ).rejects.toBeInstanceOf(OfferingScheduleConflictError);
      expect(await CourseOffering.countDocuments({ academicTermId })).toBe(1);
    });

    it.each(["delete", "rename"] as const)(
      "serializes offering creation against course %s after its catalogue read",
      async (action) => {
        const academicTermId = await createTerm();
        const courseCode = `TEST-RACE-${action.toUpperCase()}-${randomUUID().slice(0, 8)}`;
        const course = await Course.create({
          code: courseCode,
          name: courseCode,
          creditHours: 3,
          courseType: "core",
          faculty: "MET",
          majors: ["MET"],
          recommendedSemesters: [5],
          offeringSeasons: ["winter"],
          prerequisites: [],
          requiredSessions: { lecture: 1, tutorial: 0, lab: 0 },
        });
        let signalCourseRead!: () => void;
        let allowCreateToContinue!: () => void;
        const courseReadReached = new Promise<void>((resolve) => {
          signalCourseRead = resolve;
        });
        const createMayContinue = new Promise<void>((resolve) => {
          allowCreateToContinue = resolve;
        });
        let paused = false;
        const originalFind = Course.find.bind(Course);
        vi.spyOn(Course, "find").mockImplementation(((
          filter: Parameters<typeof Course.find>[0],
          projection: Parameters<typeof Course.find>[1],
          options: Parameters<typeof Course.find>[2],
        ) => {
          const query = originalFind(filter, projection, options);
          const requestedCodes = (filter as { code?: { $in?: string[] } }).code?.$in;
          if (!requestedCodes?.includes(courseCode)) return query;
          return {
            session(session: ClientSession) {
              const sessionQuery = query.session(session);
              return {
                async lean() {
                  const records = await sessionQuery.lean();
                  if (!paused) {
                    paused = true;
                    signalCourseRead();
                    await createMayContinue;
                  }
                  return records;
                },
              };
            },
          } as never;
        }) as never);

        const creating = createOfferingRecord({
          academicTermId,
          courseCode,
          instructors: ["Dr. Test"],
          eligibleGroups: [{ major: "MET", semester: 5 }],
          published: false,
          slots: [
            {
              component: "lecture",
              groupNumber: "1",
              day: 1,
              startTime: "10:00",
              endTime: "11:00",
              room: "RACE-101",
              maximumCapacity: 30,
            },
          ],
        });
        await courseReadReached;

        let competingMutationSettled = false;
        const competingMutation = (
          action === "delete"
            ? courseService.deleteCourse(course._id.toString())
            : courseService.updateCourse(course._id.toString(), { code: `${courseCode}-NEW` })
        ).then(
          () => {
            competingMutationSettled = true;
            return { error: null };
          },
          (error: unknown) => {
            competingMutationSettled = true;
            return { error };
          },
        );
        await new Promise((resolve) => setTimeout(resolve, 30));
        expect(competingMutationSettled).toBe(false);

        allowCreateToContinue();
        await expect(creating).resolves.toMatchObject({ course: { code: courseCode } });
        const result = await competingMutation;
        expect(result.error).toBeInstanceOf(
          action === "delete" ? CourseReferencedError : CourseCodeReferencedError,
        );
        expect(await Course.countDocuments({ code: courseCode })).toBe(1);
        expect(await CourseOffering.countDocuments({ academicTermId, courseCode })).toBe(1);
        vi.restoreAllMocks();
      },
    );

    it("rolls back earlier seat reservations when another requested session is full", async () => {
      const academicTermId = await createTerm();
      const courseCode = "TEST-SEAT-ROLLBACK";
      const offering = await createOffering(academicTermId, courseCode, [
        { ...slot("lecture-1-1", 1, "A101"), maximumCapacity: 1 },
        {
          id: "tutorial-1-1",
          component: "tutorial",
          groupNumber: "1",
          sessionNumber: 1,
          day: 2,
          startTime: "10:00",
          endTime: "11:00",
          room: "A102",
          instructor: null,
          maximumCapacity: 1,
        },
      ]);
      // Initialize legacy reconciliation before simulating persisted occupancy.
      await withOfferingMutation(academicTermId, async () => undefined);
      await CourseOffering.updateOne(
        { _id: offering._id, "slots.id": "tutorial-1-1" },
        { $set: { "slots.$.assignedStudentCount": 1 } },
      );

      await expect(
        withOfferingMutation(academicTermId, (session) =>
          moveScheduleGroupSeats({
            academicTermId,
            from: [],
            to: [{ courseCode, slotIds: ["lecture-1-1", "tutorial-1-1"] }],
            session,
          }),
        ),
      ).rejects.toThrow("No seat is available");
      const persisted = await CourseOffering.findById(offering._id).lean();
      expect(persisted?.slots.map((item) => item.assignedStudentCount)).toEqual([0, 1]);
    });

    it("lets only one concurrent schedule take the last seat", async () => {
      const academicTermId = await createTerm();
      const courseCode = "TEST-SEAT-LAST";
      await createOffering(academicTermId, courseCode, [
        { ...slot("lecture-1-1", 1, "A101"), maximumCapacity: 1 },
      ]);
      const reserve = () =>
        withOfferingMutation(academicTermId, (session) =>
          moveScheduleGroupSeats({
            academicTermId,
            from: [],
            to: [{ courseCode, slotIds: ["lecture-1-1"] }],
            session,
          }),
        );
      const outcomes = await Promise.allSettled([reserve(), reserve()]);

      expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
      expect(outcomes.filter((outcome) => outcome.status === "rejected")).toHaveLength(1);
      const persisted = await CourseOffering.findOne({ courseCode }).lean();
      expect(persisted?.slots[0]?.assignedStudentCount).toBe(1);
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

    it("preserves a published offering when its last required slot is deleted", async () => {
      const academicTermId = await createTerm();
      const offering = await createOffering(academicTermId, "TEST-LAST-LECTURE", [
        slot("lecture-1-1", 1, "A101"),
      ]);

      await expect(deleteOfferingSlot(offering.id, "lecture-1-1")).rejects.toBeInstanceOf(
        InvalidOfferingError,
      );
      expect(await CourseOffering.findById(offering.id)).toMatchObject({
        published: true,
        revision: 1,
        slots: [{ id: "lecture-1-1" }],
      });

      await CourseOffering.updateOne({ _id: offering.id }, { $set: { published: false } });
      await expect(deleteOfferingSlot(offering.id, "lecture-1-1")).resolves.toMatchObject({
        published: false,
        revision: 2,
        slots: [],
      });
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
