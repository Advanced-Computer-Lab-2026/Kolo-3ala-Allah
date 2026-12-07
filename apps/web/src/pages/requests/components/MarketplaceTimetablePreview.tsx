import { useState } from "react";
import type {
  MarketplaceParticipantView,
  MarketplaceTimetableSession,
} from "../../../shared/api/marketplace";
import { Icon } from "../../../shared/ui/Icon";
import { humanize } from "../../../shared/ui/labels";
import { iconTurn } from "../../../shared/ui/styles";
import { calendarDays, timeToMinutes } from "../../schedules/calendar";

const dayName = new Map(calendarDays.map((entry) => [entry.day, entry.name]));

function sessionsByDay(sessions: readonly MarketplaceTimetableSession[]) {
  return calendarDays
    .map(({ day, name }) => ({
      day,
      name,
      sessions: sessions
        .filter((session) => session.day === day)
        .sort(
          (left, right) =>
            timeToMinutes(left.startTime) - timeToMinutes(right.startTime) ||
            left.courseCode.localeCompare(right.courseCode),
        ),
    }))
    .filter((entry) => entry.sessions.length > 0);
}

function daysOffLabel(daysOff: readonly number[]) {
  if (daysOff.length === 0) return "No days off";
  const names = calendarDays
    .filter((entry) => daysOff.includes(entry.day))
    .map((entry) => dayName.get(entry.day)!);
  return `Days off: ${names.join(", ")}`;
}

/**
 * Whole-schedule preview of the group the viewer would move to. It shows only that
 * group's own sessions, never the other students' identities or schedules.
 * `defaultOpen` expands it when the student still has to decide.
 */
export function MarketplaceTimetablePreview({
  viewer,
  defaultOpen,
  headingId,
}: {
  viewer: MarketplaceParticipantView;
  defaultOpen: boolean;
  headingId: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const timetable = viewer.destinationTimetable;
  const days = timetable ? sessionsByDay(timetable.sessions) : [];
  const dayCount = days.length;
  const sessionCount = timetable?.sessions.length ?? 0;
  const bodyId = `${headingId}-timetable`;

  return (
    <details
      className="group mt-4 rounded-lg border border-line bg-surface/50"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
        <span>
          Preview Group {viewer.destinationGroup} timetable
          <span className="sr-only"> (the schedule you would follow after this exchange)</span>
        </span>
        <Icon name="chevronRight" className={`size-3.5 shrink-0 ${iconTurn}`} />
      </summary>

      <div id={bodyId} className="space-y-3 border-t border-line px-3 py-3 text-xs">
        <p className="text-muted">
          You are in <span className="font-semibold text-ink">Group {viewer.currentGroup}</span>{" "}
          now. After a completed exchange you would follow{" "}
          <span className="font-semibold text-ink">Group {viewer.destinationGroup}</span>
          {timetable && sessionCount > 0
            ? `: ${sessionCount} ${sessionCount === 1 ? "session" : "sessions"} across ${dayCount} ${dayCount === 1 ? "day" : "days"}.`
            : "."}
        </p>

        {!timetable && (
          <p role="status" className="text-muted">
            The Group {viewer.destinationGroup} timetable isn’t available right now. Refresh the
            page to try again before you confirm.
          </p>
        )}

        {timetable && sessionCount === 0 && (
          <p role="status" className="text-muted">
            Group {viewer.destinationGroup} has no scheduled sessions yet.
          </p>
        )}

        {timetable && sessionCount > 0 && (
          <>
            <p className="font-semibold text-ink">{daysOffLabel(timetable.daysOff)}</p>
            <div className="space-y-3">
              {days.map((entry) => (
                <section key={entry.day} aria-label={entry.name}>
                  <h4 className="text-xs font-bold text-secondary">{entry.name}</h4>
                  <ul className="mt-1 divide-y divide-line/70">
                    {entry.sessions.map((session) => (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-2"
                      >
                        <span className="w-24 shrink-0 font-semibold text-ink tabular-nums">
                          {session.startTime}–{session.endTime}
                        </span>
                        <span className="min-w-0 flex-1 break-words">
                          <span className="font-semibold text-ink">{session.courseCode}</span>
                          <span className="text-muted"> {session.courseName}</span>
                          <span className="block text-muted">
                            {humanize(session.component)} · Group {session.groupNumber} ·{" "}
                            {session.room}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
