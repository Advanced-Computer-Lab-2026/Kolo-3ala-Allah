import { Link } from "react-router";
import { scheduleUnavailableMessages, useWeeklySchedule } from "../../../shared/api/schedules";
import { Icon } from "../../../shared/ui/Icon";
import { QueryState } from "../../../shared/ui/QueryState";
import { glassPanel, textLink } from "../../../shared/ui/styles";
import { sessionsForToday } from "../today";
import { formatCairoDate } from "../../../shared/ui/labels";

export function TodayScheduleCard({ now }: { now: Date }) {
  const weekly = useWeeklySchedule(null, true);
  const result = weekly.data;
  const schedule = result?.schedule;
  const sessions = schedule ? sessionsForToday(schedule.sessions, now) : [];
  const weekday = formatCairoDate(now, {
    weekday: "long",
  });

  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="today-schedule-title">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="today-schedule-title" className="text-lg font-semibold">
            Today’s schedule
          </h2>
          <p className="mt-1 text-xs text-muted">{weekday} · Africa/Cairo</p>
        </div>
        <Link className={textLink} to="/timetable">
          Full timetable <Icon name="arrow" />
        </Link>
      </header>
      <QueryState
        pending={weekly.isPending}
        error={weekly.isError}
        retry={() => weekly.refetch()}
        variant="compact"
        pendingMessage="Loading today’s schedule…"
        errorMessage="Could not load today’s schedule."
      />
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
            <ul className="divide-y divide-line border-t border-line">
              {sessions.map((session) => (
                <li key={session.id} className="py-4">
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <h3 className="text-sm font-semibold">
                      {session.courseCode} · {session.courseName}
                    </h3>
                    <span className="text-sm font-semibold tabular-nums">
                      {session.startTime}–{session.endTime}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted capitalize">
                    {session.component} · Group {session.groupNumber} · {session.room}
                  </p>
                  {session.instructor && (
                    <p className="mt-1 text-xs text-muted">{session.instructor}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="border-t border-line py-5">
              <h3 className="text-sm font-semibold">Day off</h3>
              <p className="mt-1 text-xs text-muted">No assigned sessions today.</p>
            </div>
          )}
          <p className="mt-4 border-t border-black/5 pt-4 text-xs text-muted">
            {schedule.term.name} · {sessions.length}{" "}
            {sessions.length === 1 ? "session" : "sessions"} today
          </p>
        </>
      )}
    </section>
  );
}
