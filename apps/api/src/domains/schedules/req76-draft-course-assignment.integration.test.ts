import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createStudentFixture } from "../accounts/test-support.js";
import { Course } from "../courses/model.js";
import { CourseOffering } from "../offerings/model.js";
import { termService } from "../terms/service.js";
import { assignAdvisingDraftCourseSlots } from "./draft-course-assignment.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { initScheduleFixtureModels } from "./test-support.js";

const actor = { id: "staff", role: "advisor" };
describe.skipIf(!process.env.MONGODB_TEST_URI)("REQ-76 atomic draft slot assignment", () => {
  const dbName = `chronos_req76_test_${randomUUID().replaceAll("-", "")}`;
  let termId: string;
  let counter = 100;
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI!, { dbName });
    await initScheduleFixtureModels();
    termId = (
      await termService.createTerm({
        name: "Winter",
        academicYear: "2876/2877",
        season: "winter",
        startsAt: "2876-01-01T00:00:00Z",
        endsAt: "2876-05-01T00:00:00Z",
        teachingStartsAt: "2876-01-10T00:00:00Z",
        teachingEndsAt: "2876-04-20T00:00:00Z",
        advisingDeadline: "2876-01-05T00:00:00Z",
        swapDeadline: "2876-01-20T00:00:00Z",
      })
    ).id;
  });
  afterAll(async () => {
    try {
      if (mongoose.connection.name === dbName && /^chronos_req76_test_[a-f\d]{32}$/.test(dbName))
        await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  async function fixture(capacity = 2) {
    const code = `CSEN ${++counter}`;
    await Course.create({
      code,
      name: "Fictional scheduling course",
      creditHours: 4,
      courseType: "core",
      faculty: "MET",
      majors: ["CS"],
      recommendedSemesters: [5],
      offeringSeasons: ["winter"],
      prerequisites: [],
      requiredSessions: { lecture: 1, tutorial: 2, lab: 1 },
    });
    const slots = ["lecture", "tutorial", "tutorial", "lab"].map((component, index) => ({
      id: `slot-${index}`,
      component,
      groupNumber: "1",
      sessionNumber: index === 2 ? 2 : 1,
      day: index,
      startTime: "08:30",
      endTime: "10:30",
      room: "C1",
      maximumCapacity: capacity,
      assignedStudentCount: 0,
    }));
    const offering = await CourseOffering.create({
      academicTermId: termId,
      courseCode: code,
      published: true,
      revision: 1,
      instructors: ["Fictional instructor"],
      eligibleGroups: [{ major: "CS", semester: 5 }],
      slots,
    });
    async function student() {
      const id = await createStudentFixture({
        name: "REQ76 Fictional Student",
        major: "CS",
        currentSemester: 5,
        currentAcademicTermId: termId,
      });
      const schedule = await StudentSchedule.create({
        studentUserId: id,
        academicTermId: termId,
        kind: "advising",
        revision: 1,
        requiredCourseCodes: [code],
        assignments: [{ courseCode: code, offeringRevision: 1, slotIds: [] }],
      });
      return { id, schedule };
    }
    return {
      code,
      offering,
      student,
      input: { expectedRevision: 1, offeringRevision: 1, slotIds: slots.map((slot) => slot.id) },
    };
  }
  it.each(["advisor", "coordinator"])(
    "assigns all meetings as %s, increments counts once and rejects replay",
    async (role) => {
      const f = await fixture();
      const s = await f.student();
      const result = await assignAdvisingDraftCourseSlots(
        { ...actor, role },
        s.id,
        f.code,
        f.input,
      );
      expect(result.schedule?.sessions).toHaveLength(4);
      expect(result.schedule?.revision).toBe(2);
      expect(
        (await CourseOffering.findById(f.offering._id))!.slots.map(
          (slot) => slot.assignedStudentCount,
        ),
      ).toEqual([1, 1, 1, 1]);
      await expect(
        assignAdvisingDraftCourseSlots(actor, s.id, f.code, f.input),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        assignAdvisingDraftCourseSlots(actor, s.id, f.code, { ...f.input, expectedRevision: 2 }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await CourseOffering.findById(f.offering._id))!.slots[0]!.assignedStudentCount).toBe(
        1,
      );
    },
  );
  it("lets exactly one of two concurrent students take the final seat", async () => {
    const f = await fixture(1);
    const a = await f.student();
    const b = await f.student();
    const results = await Promise.allSettled(
      [a, b].map((s) => assignAdvisingDraftCourseSlots(actor, s.id, f.code, f.input)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toMatchObject([
      { reason: { status: 409 } },
    ]);
    expect(
      (await CourseOffering.findById(f.offering._id))!.slots.map(
        (slot) => slot.assignedStudentCount,
      ),
    ).toEqual([1, 1, 1, 1]);
    const schedules = await StudentSchedule.find({ studentUserId: { $in: [a.id, b.id] } });
    expect(schedules.map((s) => s.revision).sort()).toEqual([1, 2]);
    expect(schedules.filter((s) => s.assignments[0]!.slotIds.length === 0)).toHaveLength(1);
  });
  it("serializes concurrent edits of the same draft without double-counting seats", async () => {
    const f = await fixture();
    const student = await f.student();
    const results = await Promise.allSettled(
      [actor, { ...actor, role: "coordinator" }].map((staff) =>
        assignAdvisingDraftCourseSlots(staff, student.id, f.code, f.input),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toMatchObject([
      { reason: { status: 409 } },
    ]);
    expect(
      (await CourseOffering.findById(f.offering._id))!.slots.map(
        (slot) => slot.assignedStudentCount,
      ),
    ).toEqual([1, 1, 1, 1]);
  });
  it("allows adjacent meetings that touch without overlapping", async () => {
    const f = await fixture();
    const student = await f.student();
    await CourseOffering.updateOne(
      { _id: f.offering._id },
      { $set: { "slots.1.day": 0, "slots.1.startTime": "10:30", "slots.1.endTime": "12:30" } },
    );
    expect(
      (await assignAdvisingDraftCourseSlots(actor, student.id, f.code, f.input)).schedule?.sessions,
    ).toHaveLength(4);
  });
  it("rejects a Normal Student and missing students without writes", async () => {
    const f = await fixture();
    const normal = await createStudentFixture({
      name: "REQ76 Normal",
      role: "normal-student",
      currentAcademicTermId: termId,
    });
    await expect(
      assignAdvisingDraftCourseSlots(actor, normal, f.code, f.input),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      assignAdvisingDraftCourseSlots(
        actor,
        new mongoose.Types.ObjectId().toString(),
        f.code,
        f.input,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      (await CourseOffering.findById(f.offering._id))!.slots.map(
        (slot) => slot.assignedStudentCount,
      ),
    ).toEqual([0, 0, 0, 0]);
  });
  it.each([
    "missing",
    "unknown",
    "duplicate",
    "stale-offering",
    "unpublished",
    "internal-overlap",
    "retained-overlap",
    "full-later-meeting",
    "review-ready",
    "unchosen",
  ])("rejects %s without partial assignments or seat writes", async (problem) => {
    const f = await fixture();
    const s = await f.student();
    const input = { ...f.input, slotIds: [...f.input.slotIds] };
    if (problem === "missing") input.slotIds.pop();
    if (problem === "unknown") input.slotIds[0] = "missing";
    if (problem === "duplicate") input.slotIds.push(input.slotIds[0]!);
    if (problem === "stale-offering") input.offeringRevision = 99;
    if (problem === "unpublished")
      await CourseOffering.updateOne({ _id: f.offering._id }, { $set: { published: false } });
    if (problem === "internal-overlap")
      await CourseOffering.updateOne({ _id: f.offering._id }, { $set: { "slots.1.day": 0 } });
    if (problem === "retained-overlap") {
      const other = await fixture();
      await StudentSchedule.updateOne(
        { _id: s.schedule._id },
        {
          $push: {
            assignments: { courseCode: other.code, offeringRevision: 1, slotIds: ["slot-0"] },
          },
        },
      );
    }
    if (problem === "full-later-meeting") {
      // Real schedule usage makes the final meeting full even after legacy counter reconciliation.
      await CourseOffering.updateOne(
        { _id: f.offering._id },
        { $set: { "slots.3.maximumCapacity": 1 } },
      );
      const other = await f.student();
      await StudentSchedule.updateOne(
        { _id: other.schedule._id },
        { $set: { "assignments.0.slotIds": ["slot-3"] } },
      );
      await CourseOffering.updateOne(
        { _id: f.offering._id },
        { $set: { "slots.3.assignedStudentCount": 1 } },
      );
    }
    if (problem === "review-ready")
      await ScheduleWorkflow.create({
        studentUserId: s.id,
        academicTermId: termId,
        actions: [
          {
            action: "ready-for-student-review",
            occurredAt: new Date(),
            actorUserId: actor.id,
            actorRole: actor.role,
            sourceId: s.schedule._id.toString(),
            revision: 1,
          },
        ],
      });
    const before = await StudentSchedule.findById(s.schedule._id).lean();
    const seatsBefore = await CourseOffering.findById(f.offering._id).lean();
    await expect(
      assignAdvisingDraftCourseSlots(
        actor,
        s.id,
        problem === "unchosen" ? "CSEN 999" : f.code,
        input,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(await StudentSchedule.findById(s.schedule._id).lean()).toEqual(before);
    expect(await CourseOffering.findById(f.offering._id).lean()).toEqual(seatsBefore);
  });
});
