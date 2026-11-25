import { useId, useState, type CSSProperties } from "react";
import type { CalendarSession } from "../api/schedules";
import { Dialog, DialogClose } from "./Dialog";
import { glassButton, sessionComponentStyles } from "./styles";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function SessionCard({
  session,
  style,
}: {
  session: CalendarSession;
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const label = `${session.courseCode}, ${session.courseName}, ${session.component}, ${weekdays[session.day]}, ${session.startTime} to ${session.endTime}, ${session.room}, group ${session.groupNumber}`;
  const cardStyle = sessionComponentStyles[session.component].card;
  if (!style)
    return (
      <article
        aria-label={label}
        className={`${cardStyle} min-w-0 rounded-md border border-neutral-200 border-l-4 p-3`}
      >
        <div className="flex flex-wrap items-start justify-between gap-1">
          <h3 className="text-sm font-semibold">{session.courseCode}</h3>
          <span className="text-xs font-semibold capitalize">
            {session.component} · Session {session.sessionNumber}
          </span>
        </div>
        <p className="mt-1 text-sm">{session.courseName}</p>
        <p className="mt-2 text-sm font-semibold tabular-nums">
          {session.startTime}–{session.endTime}
        </p>
        <p className="mt-1 text-sm">
          {session.room} · Group {session.groupNumber}
        </p>
        {session.instructor && <p className="mt-1 text-xs">{session.instructor}</p>}
      </article>
    );
  return (
    <>
      <button
        type="button"
        style={style}
        aria-label={`View details for ${label}`}
        onClick={() => setOpen(true)}
        className={`${cardStyle} min-w-0 overflow-hidden rounded-md border border-neutral-200 border-l-4 p-2 text-left leading-tight transition-[box-shadow,transform] duration-150 ease-out hover:ring-2 hover:ring-inset hover:ring-accent active:scale-[0.97] active:duration-75`}
      >
        <span className="block truncate text-xs font-bold">{session.courseCode}</span>
        <span className="mt-1 block truncate text-xs capitalize">{session.component}</span>
        <span className="mt-1 block truncate text-xs font-semibold tabular-nums">
          {session.startTime}–{session.endTime}
        </span>
        <span className="mt-1 block truncate text-xs">{session.room}</span>
      </button>
      {open && (
        <Dialog labelledBy={titleId} onClose={() => setOpen(false)} className="max-w-lg">
          <h2 id={titleId} className="font-editorial text-2xl">
            {session.courseCode} · {session.courseName}
          </h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:text-sm [&_dd]:font-semibold [&_dt]:text-xs [&_dt]:text-muted">
            <div>
              <dt>Session</dt>
              <dd className="capitalize">
                {session.component} · Session {session.sessionNumber}
              </dd>
            </div>
            <div>
              <dt>Group</dt>
              <dd>{session.groupNumber}</dd>
            </div>
            <div>
              <dt>Day and time</dt>
              <dd>
                {weekdays[session.day]} · {session.startTime}–{session.endTime}
              </dd>
            </div>
            <div>
              <dt>Room</dt>
              <dd>{session.room}</dd>
            </div>
            <div>
              <dt>Instructor</dt>
              <dd>{session.instructor ?? "Not recorded"}</dd>
            </div>
          </dl>
          <DialogClose className={`${glassButton} mt-6`}>Close</DialogClose>
        </Dialog>
      )}
    </>
  );
}
