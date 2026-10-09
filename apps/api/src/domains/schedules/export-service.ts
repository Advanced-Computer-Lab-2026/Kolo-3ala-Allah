import type { CurrentAccount } from "../accounts/service.js";
import { calendarService } from "./calendar-service.js";
import { processedScheduleSchema, type ProcessedSchedule } from "./calendar-contract.js";

export class ScheduleExportError extends Error {
  constructor(
    public readonly status: 403 | 409,
    message: string,
  ) {
    super(message);
  }
}

export async function getProcessedScheduleExport(
  caller: CurrentAccount,
  getWeeklySchedule = calendarService.getWeeklySchedule,
): Promise<ProcessedSchedule> {
  if (caller.role !== "normal-student" && caller.role !== "advising-student")
    throw new ScheduleExportError(403, "Only students may export their own processed schedule.");

  // Re-read through the calendar's release and academic validation rules at export time.
  // A cached preview must never allow a reopened or changed revision to be exported.
  const result = await getWeeklySchedule(caller, caller.id);
  const parsed = processedScheduleSchema.safeParse(result);
  if (
    !parsed.success ||
    parsed.data.student.id !== caller.id ||
    parsed.data.student.studentType !== caller.role ||
    parsed.data.schedule.blockingIssues.length > 0
  )
    throw new ScheduleExportError(
      409,
      "Your schedule must be validated and processed before you can download or print it.",
    );

  return parsed.data;
}
