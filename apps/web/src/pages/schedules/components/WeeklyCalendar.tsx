import { useState } from "react";
import { glassButton, sessionComponentStyles } from "../../../shared/ui/styles";
import { Icon } from "../../../shared/ui/Icon";
import type { CalendarSession } from "../../../shared/api/schedules";
import { CalendarGrid } from "./CalendarGrid";
import { DayList } from "./DayList";

export function WeeklyCalendar({ sessions }: { sessions: CalendarSession[] }) {
  const [view, setView] = useState<"calendar" | "list">(() =>
    typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches
      ? "list"
      : "calendar",
  );
  return (
    <section aria-label="Weekly schedule" className="min-w-0">
      {sessions.length === 0 ? (
        <p className="text-sm text-muted">No sessions assigned yet.</p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Schedule display">
              {(["calendar", "list"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={view === mode}
                  className={`${glassButton} transition-colors duration-150 ${view === mode ? "border-accent bg-wash" : ""}`}
                  onClick={() => setView(mode)}
                >
                  <Icon name={mode === "calendar" ? "calendar" : "list"} className="shrink-0" />
                  {mode === "calendar" ? "Weekly calendar" : "Day list"}
                </button>
              ))}
            </div>
            <div
              className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted"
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
          {view === "calendar" ? (
            <CalendarGrid sessions={sessions} embedded compact />
          ) : (
            <DayList sessions={sessions} embedded compact />
          )}
        </>
      )}
    </section>
  );
}
