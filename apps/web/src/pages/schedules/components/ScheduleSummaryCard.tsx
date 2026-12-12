import type { WeeklySchedule } from "../../../shared/api/schedules";
import { badge } from "../../../shared/ui/styles";
import { humanize } from "../../../shared/ui/labels";
import { calendarDays } from "../calendar";

export function ScheduleSummaryCard({ result }: { result: WeeklySchedule }) {
  const schedule = result.schedule;
  return (
    <section className="px-3 py-2.5 sm:px-4" aria-label="Student and schedule details">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight wrap-anywhere">
            {result.student.fullName}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {result.student.studentId ?? "Student ID not recorded"} ·{" "}
            {humanize(result.student.studentType)}
          </p>
        </div>
        <span className={schedule ? badge.accent : badge.neutral}>
          {schedule ? humanize(schedule.stage) : "Schedule unavailable"}
        </span>
      </div>
      {schedule && (
        <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-2">
          <div>
            <dt className="text-xs font-semibold text-muted">Academic term</dt>
            <dd className="mt-0.5 text-sm font-medium">{schedule.term.name}</dd>
            <dd className="mt-1 text-xs text-muted">{schedule.term.academicYear} · Africa/Cairo</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Workflow</dt>
            <dd className="mt-0.5 text-sm font-medium">{humanize(schedule.workflow.status)}</dd>
            <dd className="mt-1 text-xs text-muted">
              Revision {schedule.revision}
              {schedule.groupNumber && ` · Standard group ${schedule.groupNumber}`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Days off</dt>
            <dd className="mt-0.5 text-sm font-medium">
              {calendarDays
                .filter((day) => schedule.daysOff.includes(day.day))
                .map((day) => day.name)
                .join(", ") || "None"}
            </dd>
            <dd className="mt-1 text-xs text-muted">
              {schedule.stage === "draft"
                ? "Based on current draft assignments"
                : "No assigned sessions on these days"}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
