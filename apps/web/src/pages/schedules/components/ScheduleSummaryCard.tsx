import type { WeeklySchedule } from "../../../shared/api/schedules";
import { glassPanel } from "../../../shared/ui/styles";
import { humanize } from "../../../shared/ui/labels";
import { calendarDays } from "../calendar";

export function ScheduleSummaryCard({
  result,
  className = "mb-4",
}: {
  result: WeeklySchedule;
  className?: string;
}) {
  const schedule = result.schedule;
  return (
    <section
      className={`${glassPanel} ${className} p-4 sm:p-5`}
      aria-label="Student and schedule details"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{result.student.fullName}</h2>
          <p className="mt-1 text-xs text-muted">
            {result.student.studentId ?? "Student ID not recorded"} ·{" "}
            {humanize(result.student.studentType)}
          </p>
        </div>
        <span className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white">
          {schedule ? humanize(schedule.stage) : "Schedule unavailable"}
        </span>
      </div>
      {schedule && (
        <dl className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-muted">Academic term</dt>
            <dd className="mt-2 text-sm font-semibold">{schedule.term.name}</dd>
            <dd className="mt-1 text-xs text-muted">{schedule.term.academicYear} · Africa/Cairo</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Workflow</dt>
            <dd className="mt-2 text-sm font-semibold">{humanize(schedule.workflow.status)}</dd>
            <dd className="mt-1 text-xs text-muted">
              Revision {schedule.revision}
              {schedule.groupNumber && ` · Standard group ${schedule.groupNumber}`}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Days off</dt>
            <dd className="mt-2 text-sm font-semibold">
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
