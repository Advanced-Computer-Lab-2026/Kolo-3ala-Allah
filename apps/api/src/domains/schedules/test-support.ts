import { randomUUID } from "node:crypto";
import type { ScheduleAction } from "./contract.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";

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
