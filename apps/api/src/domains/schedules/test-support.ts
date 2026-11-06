import { randomUUID } from "node:crypto";
import type { ScheduleAction } from "./contract.js";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";

/** Test fixture only: a student schedule assigning one course, released through the given workflow actions. */
export async function createStudentScheduleFixture(input: {
  academicTermId: string;
  courseCode: string;
  actions: readonly ScheduleAction[];
  kind?: "advising" | "standard";
}) {
  const { academicTermId, courseCode, actions, kind = "advising" } = input;
  const studentUserId = randomUUID();
  const schedule = await StudentSchedule.create({
    studentUserId,
    academicTermId,
    kind,
    revision: 1,
    requiredCourseCodes: [courseCode],
    assignments: [{ courseCode, offeringRevision: 1, slotIds: ["lecture-1-1"] }],
  });
  await ScheduleWorkflow.create({
    studentUserId,
    academicTermId,
    actions: actions.map((action, index) => ({
      action,
      occurredAt: new Date(Date.UTC(2026, 0, 1, index)),
      actorUserId: "staff",
      sourceId: schedule._id.toString(),
      revision: 1,
      actorRole: kind === "standard" ? "coordinator" : "advisor",
    })),
  });
  return { studentUserId, scheduleId: schedule._id.toString() };
}

export async function initScheduleFixtureModels() {
  await Promise.all([
    StudentSchedule.init(),
    StandardScheduleTemplate.init(),
    ScheduleWorkflow.init(),
  ]);
}

/** Test fixture only: current schedule state for an existing student. */
export async function createExistingStudentScheduleFixture(input: {
  studentUserId: string;
  academicTermId: string;
  courses: readonly { courseCode: string; slotIds?: readonly string[] }[];
}) {
  const schedule = await StudentSchedule.create({
    studentUserId: input.studentUserId,
    academicTermId: input.academicTermId,
    kind: "advising",
    revision: 1,
    requiredCourseCodes: input.courses.map((course) => course.courseCode),
    assignments: input.courses.map((course) => ({
      courseCode: course.courseCode,
      offeringRevision: 1,
      slotIds: [...(course.slotIds ?? [])],
    })),
  });
  return schedule._id.toString();
}

/** Test fixture only: one published standard template assigning a single course slot. */
export async function createStandardTemplateFixture(input: {
  academicTermId: string;
  courseCode: string;
  slotId: string;
}) {
  const template = await StandardScheduleTemplate.create({
    academicTermId: input.academicTermId,
    major: "CS",
    semester: 5,
    groupNumber: `G-${randomUUID().slice(0, 8)}`,
    published: true,
    assignments: [{ courseCode: input.courseCode, offeringRevision: 4, slotIds: [input.slotId] }],
  });
  return template._id.toString();
}

export async function readTermScheduleReferences(academicTermId: string) {
  const [students, templates, workflows] = await Promise.all([
    StudentSchedule.find({ academicTermId }).sort({ _id: 1 }).lean(),
    StandardScheduleTemplate.find({ academicTermId }).sort({ _id: 1 }).lean(),
    ScheduleWorkflow.find({ academicTermId }).sort({ _id: 1 }).lean(),
  ]);
  return { students, templates, workflows };
}
