import type { CalendarSession, WeeklySchedule } from "../../shared/api/schedules";
import type { ScheduleSlot } from "./queries";

export function canRequestSlotChange(
  role: string,
  weekly: WeeklySchedule | undefined,
  now = Date.now(),
) {
  const schedule = weekly?.schedule;
  const deadline = schedule?.term.advisingDeadline;
  return Boolean(
    role === "advising-student" &&
    weekly?.availability === "available" &&
    schedule?.kind === "advising" &&
    schedule.stage === "review-ready" &&
    schedule.workflow.status === "ready-for-student-review" &&
    deadline &&
    Number.isFinite(Date.parse(deadline)) &&
    now <= Date.parse(deadline),
  );
}

export function findCurrentSlotReference(
  sessions: readonly CalendarSession[] | undefined,
  courseCode: string,
  slot: ScheduleSlot,
) {
  if (!sessions) return undefined;
  const matches = sessions.filter(
    (session) =>
      session.courseCode === courseCode &&
      session.component === slot.type &&
      session.groupNumber === slot.groupNumber &&
      session.sessionNumber === slot.sessionNumber &&
      session.startTime === slot.startTime &&
      session.endTime === slot.endTime &&
      session.room === slot.room,
  );
  return matches.length === 1 ? matches[0] : undefined;
}
