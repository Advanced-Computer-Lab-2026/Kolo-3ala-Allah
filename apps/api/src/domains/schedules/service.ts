import { ScheduleWorkflow } from "./model.js";
import { deriveScheduleStatus, type StudentType } from "./workflow.js";

export async function getScheduleSummary(
  userId: string,
  studentType: StudentType,
  academicTermId: string | null,
) {
  const workflow = academicTermId
    ? await ScheduleWorkflow.findOne({ studentUserId: userId, academicTermId }).lean()
    : null;
  return deriveScheduleStatus(studentType, workflow?.actions ?? []);
}
