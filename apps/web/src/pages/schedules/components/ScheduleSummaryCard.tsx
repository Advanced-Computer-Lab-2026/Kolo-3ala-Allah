import type { WeeklySchedule } from "../../../shared/api/schedules";
import { glassPanel } from "../../../shared/ui/styles";
import { humanize } from "../../../shared/ui/labels";
import { calendarDays } from "../calendar";

export function ScheduleSummaryCard({ result }: { result: WeeklySchedule }) {
  const schedule = result.schedule;
  return (
    <section className={`${glassPanel} mb-4 p-4 sm:p-5`} aria-label="Student and schedule details">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{result.student.fullName}</h2>
          <p className="mt-1 text-xs text-muted">
            {result.student.studentId ?? "Student ID not recorded"} ·{" "}
            {humanize(result.student.studentType)}
          </p>
        </div>
        <span className="rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-white">
          {schedule ? humanize(schedule.stage) : "Schedule unavailable"}
        </span>
      </div>
      {schedule && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase text-muted">Academic term</p>
            <p className="mt-2 text-sm font-semibold">{schedule.term.name}</p>
            <p className="mt-1 text-xs text-muted">{schedule.term.academicYear} · Africa/Cairo</p>
          </div>
          <div className="rounded-2xl border border-white bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase text-muted">Workflow</p>
            <p className="mt-2 text-sm font-semibold">{humanize(schedule.workflow.status)}</p>
            <p className="mt-1 text-xs text-muted">
              Revision {schedule.revision}
              {schedule.groupNumber && ` · Standard group ${schedule.groupNumber}`}
            </p>
          </div>
          <div className="rounded-2xl border border-white bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase text-muted">Days off</p>
            <p className="mt-2 text-sm font-semibold">
              {calendarDays
                .filter((day) => schedule.daysOff.includes(day.day))
                .map((day) => day.name)
                .join(", ") || "None"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {schedule.stage === "draft"
                ? "Based on current draft assignments"
                : "No assigned sessions on these days"}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
