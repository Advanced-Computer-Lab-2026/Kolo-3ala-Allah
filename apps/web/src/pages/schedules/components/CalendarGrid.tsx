import type { CSSProperties } from "react";
import type { CalendarSession } from "../../../shared/api/schedules";
import { glassPanel } from "../../../shared/ui/styles";
import { calendarDays, calendarRows, sessionRowSpan, minuteLabel, sessionLanes } from "../calendar";
import { SessionCard } from "../../../shared/ui/SessionCard";

export function CalendarGrid({
  sessions,
  embedded = false,
  compact = false,
}: {
  sessions: CalendarSession[];
  embedded?: boolean;
  compact?: boolean;
}) {
  const rows = calendarRows(sessions, compact);
  const days = compact
    ? calendarDays.filter(({ day }) => sessions.some((session) => session.day === day))
    : calendarDays;
  const dayColumns = compact
    ? `4rem repeat(${days.length}, minmax(7.25rem, 1fr))`
    : "76px repeat(7, minmax(0, 1fr))";
  const columns = "grid grid-cols-(--timetable-day-columns) gap-x-1.5";
  return (
    <div className={embedded ? "" : `${glassPanel} p-4 sm:p-5`}>
      <p className={`${compact ? "mb-3" : "mb-4"} text-xs leading-relaxed text-muted`}>
        Weekly recurring times · Africa/Cairo · {sessions.length} sessions
        <span className="ml-2">
          · Scroll sideways to see every day, or use Day list. Select a meeting for details.
        </span>
      </p>
      <div
        className={compact ? "overflow-x-auto pb-1" : "overflow-x-auto pb-4"}
        tabIndex={0}
        role="region"
        aria-label="Weekly calendar, scroll horizontally for all days"
      >
        <div
          className={compact ? "" : "min-w-[1120px]"}
          style={{ "--timetable-day-columns": dayColumns } as CSSProperties}
        >
          <div className={`${columns} ${compact ? "mb-1.5" : "mb-3 gap-x-2"}`}>
            <span className="self-center text-xs font-semibold text-muted">TIME</span>
            {days.map(({ day, name }) => (
              <h2
                key={day}
                className={
                  compact
                    ? "rounded-lg bg-wash py-2.5 text-center text-xs font-semibold"
                    : "rounded-xl border border-neutral-200 bg-white py-3 text-center text-xs font-semibold"
                }
              >
                {name}
              </h2>
            ))}
          </div>
          <div
            className={`${columns} ${compact ? "" : "gap-x-2"} border-b border-line`}
            style={{ gridTemplateRows: rows.map((row) => `${row.height}px`).join(" ") }}
          >
            {rows.map((row, index) => (
              <div
                key={row.start}
                className="pointer-events-none col-span-full grid grid-cols-subgrid border-t border-line"
                style={{ gridRow: index + 1 }}
              >
                <div className="flex flex-col justify-center gap-1 pr-2 text-xs text-muted tabular-nums">
                  <span className="font-semibold">{minuteLabel(row.start)}</span>
                  <span>{minuteLabel(row.end)}</span>
                </div>
              </div>
            ))}
            {days.map(({ day, name }, dayIndex) => {
              const lanes = sessionLanes(sessions.filter((s) => s.day === day));
              return (
                <div
                  key={day}
                  aria-label={name}
                  className={`relative row-[1/-1] grid grid-rows-subgrid gap-x-1 rounded-xl bg-surface grid-cols-[repeat(var(--calendar-lanes),minmax(0,1fr))]`}
                  style={
                    {
                      "--calendar-lanes": lanes.laneCount,
                      gridColumn: dayIndex + 2,
                    } as CSSProperties
                  }
                >
                  {!lanes.items.length && (
                    <p className="col-span-full row-[1/-1] flex flex-col items-center justify-center gap-2 border border-dashed border-line bg-white px-3 text-center text-xs font-semibold text-muted">
                      <span>Day off</span>
                      <span className="text-xs font-normal leading-relaxed">
                        No assigned sessions
                        <br />
                        All day
                      </span>
                    </p>
                  )}
                  {lanes.items.map(({ session, lane }) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      style={{
                        gridRow: sessionRowSpan(session, rows),
                        gridColumn: lane + 1,
                        zIndex: 1,
                      }}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
