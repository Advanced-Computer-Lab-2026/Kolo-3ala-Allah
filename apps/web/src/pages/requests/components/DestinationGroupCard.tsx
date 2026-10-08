import { useState, useMemo } from "react";
import type { DestinationGroupSchedule } from "../../../shared/api/requests";
import { calendarDays } from "../../schedules/calendar";
import { CalendarGrid } from "../../schedules/components/CalendarGrid";
import { DayList } from "../../schedules/components/DayList";
import { Icon } from "../../../shared/ui/Icon";
import { sessionComponentStyles } from "../../../shared/ui/styles";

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

  const { lectures, tutorials, labs } = useMemo(() => {
    const lecs = group.sessions.filter((s) => s.component === "lecture");
    const tuts = group.sessions.filter((s) => s.component === "tutorial");
    const lbs = group.sessions.filter((s) => s.component === "lab");
    return { lectures: lecs, tutorials: tuts, labs: lbs };
  }, [group.sessions]);

  const daysOffNames = useMemo(() => {
    return group.daysOff
      .map((dayNum) => calendarDays.find((d) => d.day === dayNum)?.name ?? "")
      .filter(Boolean);
  }, [group.daysOff]);

  return (
    <article
      aria-labelledby={`destination-group-heading-${group.groupNumber}`}
      className="rounded-3xl border border-white/90 bg-[linear-gradient(135deg,#ffffffea,#f9fbfec4)] p-6 shadow-glass backdrop-blur-2xl transition-all duration-200 hover:shadow-lg"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-5">
        <div className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-ink font-bold text-white shadow-md text-lg">
            {group.groupNumber.startsWith("G") ? group.groupNumber : `G${group.groupNumber}`}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id={`destination-group-heading-${group.groupNumber}`}
                className="text-lg font-bold tracking-tight text-ink"
              >
                Group {group.groupNumber}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                <Icon name="check" />
                {group.courseCodes.length}/{group.courseCodes.length} Exact Matches
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {group.major} · Semester {group.semester} · {group.sessions.length} weekly sessions
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-4">
          {onSelectionChange && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-xs font-semibold text-ink">
              <input
                checked={selected}
                disabled={selectionDisabled}
                onChange={(event) => onSelectionChange(event.target.checked)}
                type="checkbox"
              />
              Request this group
            </label>
          )}

          {/* Days off badge */}
          <div className="flex flex-col items-end gap-1">
            <span className="text-[10px] font-bold tracking-wider text-muted uppercase">
              Days Off
            </span>
            <div className="flex flex-wrap gap-1">
              {daysOffNames.length > 0 ? (
                daysOffNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-lg border border-black/10 bg-white/80 px-2 py-0.5 text-xs font-semibold text-ink"
                  >
                    {name}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted">No full days off</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Courses Summary Strip */}
      <div className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-muted">Exact Course Set:</span>
          {group.courseCodes.map((code) => (
            <span
              key={code}
              className="rounded-md border border-black/10 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-ink"
            >
              {code}
            </span>
          ))}
        </div>

        {/* View Switcher */}
        <div
          role="group"
          aria-label="Display mode"
          className="inline-flex gap-1 rounded-xl border border-white/80 bg-black/5 p-1 text-xs"
        >
          <button
            type="button"
            onClick={() => setViewMode("components")}
            className={`cursor-pointer rounded-lg px-3 py-1 font-semibold transition-all ${
              viewMode === "components"
                ? "bg-white text-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            By Component
          </button>
          <button
            type="button"
            onClick={() => setViewMode("dayList")}
            className={`cursor-pointer rounded-lg px-3 py-1 font-semibold transition-all ${
              viewMode === "dayList" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Day List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`cursor-pointer rounded-lg px-3 py-1 font-semibold transition-all ${
              viewMode === "calendar" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Weekly Grid
          </button>
        </div>
      </div>

      {/* Content based on viewMode */}
      {viewMode === "components" && (
        <div className="space-y-4 pt-1">
          {/* Lectures Section */}
          <section aria-labelledby={`group-${group.groupNumber}-lectures`}>
            <div className="mb-2 flex items-center gap-2">
              <span className={`size-2 rounded-full ${sessionComponentStyles.lecture.marker}`} />
              <h3
                id={`group-${group.groupNumber}-lectures`}
                className="text-xs font-bold uppercase tracking-wider text-ink"
              >
                Lectures ({lectures.length})
              </h3>
            </div>
            {lectures.length === 0 ? (
              <p className="text-xs text-muted">No lecture sessions scheduled.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {lectures.map((session) => (
                  <SessionDetailBlock key={session.id} session={session} />
                ))}
              </div>
            )}
          </section>

          {/* Tutorials Section */}
          <section aria-labelledby={`group-${group.groupNumber}-tutorials`}>
            <div className="mb-2 flex items-center gap-2">
              <span className={`size-2 rounded-full ${sessionComponentStyles.tutorial.marker}`} />
              <h3
                id={`group-${group.groupNumber}-tutorials`}
                className="text-xs font-bold uppercase tracking-wider text-ink"
              >
                Tutorials ({tutorials.length})
              </h3>
            </div>
            {tutorials.length === 0 ? (
              <p className="text-xs text-muted">No tutorial sessions scheduled.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {tutorials.map((session) => (
                  <SessionDetailBlock key={session.id} session={session} />
                ))}
              </div>
            )}
          </section>

          {/* Labs Section */}
          <section aria-labelledby={`group-${group.groupNumber}-labs`}>
            <div className="mb-2 flex items-center gap-2">
              <span className={`size-2 rounded-full ${sessionComponentStyles.lab.marker}`} />
              <h3
                id={`group-${group.groupNumber}-labs`}
                className="text-xs font-bold uppercase tracking-wider text-ink"
              >
                Labs ({labs.length})
              </h3>
            </div>
            {labs.length === 0 ? (
              <p className="text-xs text-muted">No lab sessions scheduled.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {labs.map((session) => (
                  <SessionDetailBlock key={session.id} session={session} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {viewMode === "dayList" && (
        <div className="pt-2">
          <DayList sessions={group.sessions} />
        </div>
      )}

      {viewMode === "calendar" && (
        <div className="pt-2">
          <CalendarGrid sessions={group.sessions} />
        </div>
      )}
    </article>
  );
}

function SessionDetailBlock({
  session,
}: {
  session: DestinationGroupSchedule["sessions"][number];
}) {
  const dayName = calendarDays.find((d) => d.day === session.day)?.name ?? `Day ${session.day}`;
  const componentStyle = sessionComponentStyles[session.component];

  return (
    <div
      className={`rounded-xl border border-white/90 border-l-4 ${componentStyle.card} p-3 shadow-xs`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-xs font-bold">{session.courseCode}</span>
        <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider opacity-90">
          {session.component} {session.sessionNumber > 1 ? `#${session.sessionNumber}` : ""}
        </span>
      </div>
      <p className="mt-0.5 truncate text-[11px] font-medium opacity-90" title={session.courseName}>
        {session.courseName}
      </p>
      <div className="mt-2 flex items-center justify-between text-[10px] tabular-nums font-semibold opacity-95">
        <span>
          {dayName} · {session.startTime}–{session.endTime}
        </span>
        <span className="rounded bg-black/10 px-1 py-0.5">{session.room}</span>
      </div>
      {session.instructor && (
        <p className="mt-1 truncate text-[10px] opacity-75">{session.instructor}</p>
      )}
    </div>
  );
}
