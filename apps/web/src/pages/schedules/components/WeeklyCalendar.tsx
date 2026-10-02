import { useState } from "react";
import { sessionComponentStyles } from "../../../shared/ui/styles";
import { Icon } from "../../../shared/ui/Icon";
import type { CalendarSession } from "../../../shared/api/schedules";
import { CalendarGrid } from "./CalendarGrid";
import { DayList } from "./DayList";

export function WeeklyCalendar({ sessions }: { sessions: CalendarSession[] }) {
  const [view, setView] = useState<"calendar" | "list">("calendar");
  return (
    <section aria-label="Weekly schedule" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div
          className="inline-flex gap-1 rounded-2xl border border-white/90 bg-white/55 p-1.5 shadow-sm backdrop-blur-xl"
          role="group"
          aria-label="Schedule display"
        >
          {(["calendar", "list"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={view === mode}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors [&_svg]:size-4 ${view === mode ? "bg-ink text-white shadow-sm" : "bg-transparent text-muted hover:bg-white/70 hover:text-ink"}`}
              onClick={() => setView(mode)}
            >
              <Icon name={mode === "calendar" ? "calendar" : "list"} />
              {mode === "calendar" ? "Weekly calendar" : "Day list"}
            </button>
          ))}
        </div>
        <div
          className="flex flex-wrap gap-4 px-2 text-[11px] text-muted"
          aria-label="Session legend"
        >
          <span className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${sessionComponentStyles.lecture.marker}`} />
            Lecture
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${sessionComponentStyles.tutorial.marker}`} />
            Tutorial
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${sessionComponentStyles.lab.marker}`} />
            Lab
          </span>
        </div>
      </div>
      {view === "calendar" ? <CalendarGrid sessions={sessions} /> : <DayList sessions={sessions} />}
    </section>
  );
}
