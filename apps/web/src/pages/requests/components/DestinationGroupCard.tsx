import { useState } from "react";
import type { DestinationGroupSchedule } from "../../../shared/api/requests";
import { calendarDays } from "../../schedules/calendar";
import { CalendarGrid } from "../../schedules/components/CalendarGrid";
import { DayList } from "../../schedules/components/DayList";
import { glassPanel, glassButton } from "../../../shared/ui/styles";

export function DestinationGroupCard({
  group,
  selected = false,
  onSelectionChange,
  selectionDisabled = false,
}: {
  group: DestinationGroupSchedule;
  selected?: boolean;
  onSelectionChange?: (selected: boolean) => void;
  selectionDisabled?: boolean;
}) {
  const [viewMode, setViewMode] = useState<"components" | "calendar" | "dayList">("components");
  const daysOff =
    group.daysOff
      .map((day) => calendarDays.find((entry) => entry.day === day)?.name)
      .filter(Boolean)
      .join(", ") || "None";
  return (
    <article
      aria-labelledby={`destination-group-heading-${group.groupNumber}`}
      className={`${glassPanel} p-5 sm:p-6`}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <h2
            id={`destination-group-heading-${group.groupNumber}`}
            className="text-lg font-semibold"
          >
            Group {group.groupNumber}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {group.major} · Semester {group.semester} · {group.sessions.length} weekly sessions
          </p>
          <p className="mt-2 text-sm text-muted">Days off: {daysOff}</p>
          <p className="mt-1 text-sm text-muted">
            Matching courses: {group.courseCodes.join(", ") || "None"}
          </p>
        </div>
        {onSelectionChange && (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold">
            <input
              checked={selected}
              disabled={selectionDisabled}
              onChange={(event) => onSelectionChange(event.target.checked)}
              type="checkbox"
            />{" "}
            Request this group
          </label>
        )}
      </header>
      <div role="group" aria-label="Display mode" className="my-4 flex flex-wrap gap-2">
        {(
          [
            ["components", "By component"],
            ["dayList", "Day list"],
            ["calendar", "Weekly grid"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={viewMode === mode}
            onClick={() => setViewMode(mode)}
            className={`${glassButton} ${viewMode === mode ? "border-accent bg-wash" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {viewMode === "components" && (
        <div className="space-y-4">
          {(["lecture", "tutorial", "lab"] as const).map((component) => {
            const sessions = group.sessions.filter((session) => session.component === component);
            return (
              <section key={component} aria-label={`${component} sessions`}>
                <h3 className="text-sm font-semibold capitalize">
                  {component}s ({sessions.length})
                </h3>
                {sessions.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">No {component} sessions scheduled.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line border-t border-line">
                    {sessions.map((session) => (
                      <li key={session.id} className="py-3 text-sm">
                        <p className="font-semibold">
                          {session.courseCode} · {session.courseName}
                        </p>
                        <p className="mt-1 text-muted">
                          {calendarDays.find((day) => day.day === session.day)?.name ??
                            `Day ${session.day}`}{" "}
                          · {session.startTime}–{session.endTime} · {session.room} · Group{" "}
                          {session.groupNumber} · Session {session.sessionNumber}
                        </p>
                        {session.instructor && (
                          <p className="mt-1 text-xs text-muted">{session.instructor}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      {viewMode === "dayList" && <DayList sessions={group.sessions} embedded />}
      {viewMode === "calendar" && <CalendarGrid sessions={group.sessions} embedded />}
    </article>
  );
}
