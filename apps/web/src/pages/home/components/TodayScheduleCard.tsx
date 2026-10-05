import { Link } from "react-router";
import { scheduleUnavailableMessages, useWeeklySchedule } from "../../../shared/api/schedules";
import { Icon } from "../../../shared/ui/Icon";
import { SessionCard } from "../../../shared/ui/SessionCard";
import { glassPanel, softIcon, textLink, glassButton } from "../../../shared/ui/styles";
import { sessionsForToday } from "../today";

export function TodayScheduleCard({ now }: { now: Date }) {
  const weekly = useWeeklySchedule(null, true);
  const result = weekly.data;
  const schedule = result?.schedule;
  const sessions = schedule ? sessionsForToday(schedule.sessions, now) : [];
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    weekday: "long",
  }).format(now);

  return (
    <section
      className={`${glassPanel} p-[26px] max-[650px]:p-5`}
      aria-labelledby="today-schedule-title"
    >
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={softIcon}>
            <Icon name="calendar" />
          </span>
          <div>
            <h2 id="today-schedule-title" className="text-[18px] font-semibold tracking-[-0.025em]">
              Today’s schedule
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">{weekday} · Africa/Cairo</p>
          </div>
        </div>
        <Link className={textLink} to="/timetable">
          Full timetable <Icon name="arrow" />
        </Link>
      </header>
      {weekly.isPending && (
        <p role="status" className="text-xs text-muted">
          Loading today’s schedule…
        </p>
      )}
      {weekly.isError && (
        <div role="alert">
          <p className="mb-3 text-xs text-muted">Could not load today’s schedule.</p>
          <button type="button" className={glassButton} onClick={() => weekly.refetch()}>
            Try again
          </button>
        </div>
      )}
      {result && result.availability !== "available" && (
        <p className="text-xs leading-relaxed text-muted">
          {scheduleUnavailableMessages[result.availability]}
        </p>
      )}
      {schedule && (
        <>
          {schedule.stage === "review-ready" && (
            <p className="mb-4 text-xs leading-relaxed text-muted">
              Ready for your review · This schedule is not yet final.
            </p>
          )}
          {sessions.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {sessions.map((session) => (
                <li key={session.id}>
                  <SessionCard session={session} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-black/10 bg-white/40 px-5 py-6">
              <h3 className="text-sm font-semibold">Day off</h3>
              <p className="mt-1 text-xs text-muted">No assigned sessions today.</p>
            </div>
          )}
          <p className="mt-4 border-t border-black/5 pt-4 text-[10px] text-subtle">
            {schedule.term.name} · {sessions.length}{" "}
            {sessions.length === 1 ? "session" : "sessions"} today
          </p>
        </>
      )}
    </section>
  );
}
