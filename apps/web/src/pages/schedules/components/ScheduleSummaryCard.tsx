import type { WeeklySchedule } from "../../../shared/api/schedules";
import { badge } from "../../../shared/ui/styles";
import { humanize } from "../../../shared/ui/labels";
import { calendarDays } from "../calendar";

export function ScheduleSummaryCard({ result }: { result: WeeklySchedule }) {
  const schedule = result.schedule;
  return (
    <section className="px-4 py-5 sm:px-6" aria-label="Student and schedule details">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight wrap-anywhere">
            {result.student.fullName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {result.student.studentId ?? "Student ID not recorded"} ·{" "}
            {humanize(result.student.studentType)}
          </p>
        </div>
        <span className={schedule ? badge.accent : badge.neutral}>
          {schedule ? humanize(schedule.stage) : "Schedule unavailable"}
        </span>
      </div>
      {schedule && (
        <dl className="mt-4 grid gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-muted">Academic term</dt>
            <dd className="mt-1 text-sm font-semibold">{schedule.term.name}</dd>
            <dd className="mt-0.5 text-xs text-muted">
              {schedule.term.academicYear} · Africa/Cairo
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Workflow</dt>
            <dd className="mt-1 text-sm font-semibold">{humanize(schedule.workflow.status)}</dd>
            <dd className="mt-0.5 text-xs text-muted">
              Revision {schedule.revision}
              {schedule.groupNumber && ` · Standard group ${schedule.groupNumber}`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Days off</dt>
            <dd className="mt-1 text-sm font-semibold">
              {calendarDays
                .filter((day) => schedule.daysOff.includes(day.day))
                .map((day) => day.name)
                .join(", ") || "None"}
            </dd>
            <dd className="mt-0.5 text-xs text-muted">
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
