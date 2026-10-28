import type { ClientSession } from "mongoose";
import { StudentSchedule, ScheduleWorkflow } from "./model.js";
import { deriveScheduleStatus } from "./workflow.js";

// Only persisted advising schedules are candidates; processed schedules are closed.
export async function listOpenAdvisingSchedules(termId: string, session?: ClientSession) {
  const schedules = await StudentSchedule.find({ academicTermId: termId, kind: "advising" })
    .session(session ?? null)
    .lean();
  const workflows = await ScheduleWorkflow.find({
    academicTermId: termId,
    studentUserId: { $in: schedules.map((s) => s.studentUserId) },
  })
    .session(session ?? null)
    .lean();
  const byStudent = new Map(workflows.map((w) => [w.studentUserId, w]));
  return schedules
    .filter(
      (schedule) =>
        deriveScheduleStatus(
          "advising-student",
          byStudent.get(schedule.studentUserId)?.actions ?? [],
        ).status !== "processed",
    )
    .map((schedule) => ({
      studentUserId: schedule.studentUserId,
      scheduleId: schedule._id.toString(),
    }));
}
