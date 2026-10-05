import type { CSSProperties } from "react";
import type { CalendarSession } from "../../../shared/api/schedules";
import { glassPanel } from "../../../shared/ui/styles";
import { calendarDays, calendarRows, sessionRowSpan, minuteLabel, sessionLanes } from "../calendar";
import { SessionCard } from "../../../shared/ui/SessionCard";

export function CalendarGrid({ sessions }: { sessions: CalendarSession[] }) {
  const rows = calendarRows(sessions);
  return (
    <div className={`${glassPanel} p-4 sm:p-5`}>
      <p className="mb-4 text-[11px] leading-relaxed text-muted">
        Weekly recurring times · Africa/Cairo · {sessions.length} sessions
        <span className="ml-2 lg:hidden">· Scroll sideways to see every day, or use Day list.</span>
      </p>
      <div
        className="overflow-x-auto pb-4"
        tabIndex={0}
        role="region"
        aria-label="Weekly calendar, scroll horizontally for all days"
      >
        <div className="min-w-[1120px]">
          <div className="mb-3 grid grid-cols-[76px_repeat(7,minmax(0,1fr))] gap-x-2">
            <span className="self-center text-[10px] font-semibold text-muted">TIME</span>
            {calendarDays.map(({ day, name }) => (
              <h2
                key={day}
                className="rounded-xl border border-white bg-white/60 py-3 text-center text-xs font-semibold"
              >
                {name}
              </h2>
            ))}
          </div>
          <div
            className="grid grid-cols-[76px_repeat(7,minmax(0,1fr))] gap-x-2 border-b border-black/10"
            style={{ gridTemplateRows: rows.map((row) => `${row.height}px`).join(" ") }}
          >
            {rows.map((row, index) => (
              <div
                key={row.start}
                className="pointer-events-none col-span-full grid grid-cols-subgrid border-t border-black/10"
                style={{ gridRow: index + 1 }}
              >
                <div className="flex flex-col justify-center gap-1 pr-2 text-[10px] text-muted tabular-nums">
                  <span className="font-semibold">{minuteLabel(row.start)}</span>
                  <span>{minuteLabel(row.end)}</span>
                </div>
              </div>
            ))}
            {calendarDays.map(({ day, name }, dayIndex) => {
              const lanes = sessionLanes(sessions.filter((s) => s.day === day));
              return (
                <div
                  key={day}
                  aria-label={name}
                  className="relative row-[1/-1] grid grid-rows-subgrid gap-x-1 rounded-xl bg-white/25 grid-cols-[repeat(var(--calendar-lanes),minmax(0,1fr))]"
                  style={
                    {
                      "--calendar-lanes": lanes.laneCount,
                      gridColumn: dayIndex + 2,
                    } as CSSProperties
                  }
                >
                  {!lanes.items.length && (
                    <p className="col-span-full row-[1/-1] flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/10 bg-white/50 px-3 text-center text-xs font-semibold text-muted">
                      <span>Day off</span>
                      <span className="text-[10px] font-normal leading-relaxed">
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
