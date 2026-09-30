import { ScheduleWorkflow } from "./model.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { StudentType, ScheduleSummary } from "./contract.js";

export async function getScheduleSummary(
  userId: string,
  studentType: StudentType,
  academicTermId: string | null,
): Promise<ScheduleSummary> {
  const workflow = academicTermId
    ? await ScheduleWorkflow.findOne({ studentUserId: userId, academicTermId }).lean()
    : null;
  return deriveScheduleStatus(studentType, workflow?.actions ?? []);
}
