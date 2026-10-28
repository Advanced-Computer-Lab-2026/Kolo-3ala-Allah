import type { CalendarSession } from "../../../shared/api/schedules";
import { glassPanel } from "../../../shared/ui/styles";
import { calendarDays } from "../calendar";
import { SessionCard } from "../../../shared/ui/SessionCard";

export function DayList({
  sessions,
  embedded = false,
}: {
  sessions: CalendarSession[];
  embedded?: boolean;
}) {
  return (
    <div className={`${embedded ? "" : glassPanel} divide-y divide-line ${embedded ? "" : "px-5"}`}>
      {calendarDays.map(({ day, name }) => {
        const daySessions = sessions
          .filter((s) => s.day === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        return (
          <section key={day} className="py-5">
            <h2 className="mb-3 text-sm font-semibold">{name}</h2>
            {daySessions.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {daySessions.map((session) => (
                  <SessionCard key={session.id} session={session} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">Day off · No assigned sessions</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
