import { useId, useState, type CSSProperties } from "react";
import type { CalendarSession } from "../api/schedules";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";
import { DetailRow, DetailRows, PanelBody, PanelHeader, PanelSection } from "./SidePanel";
import { sessionComponentStyles } from "./styles";

type IconName = Parameters<typeof Icon>[0]["name"];

function RowLabel({ icon, children }: { icon: IconName; children: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon name={icon} className="size-4 shrink-0" />
      {children}
    </span>
  );
}

function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours === undefined || minutes === undefined || Number.isNaN(hours + minutes)
    ? undefined
    : hours * 60 + minutes;
}

/** Readable length of a weekly slot, such as "1 h 30 min"; omitted when the times do not parse. */
export function formatDuration(startTime: string, endTime: string) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === undefined || end === undefined || end <= start) return undefined;
  const total = end - start;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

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
  const componentStyle = sessionComponentStyles[session.component];
  const cardStyle = componentStyle.card;
  const duration = formatDuration(session.startTime, session.endTime);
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
        className={`${cardStyle} min-w-0 overflow-hidden rounded-md border border-neutral-200 border-l-4 p-2.5 text-left leading-tight transition-[box-shadow,transform] duration-150 ease-out hover:ring-2 hover:ring-inset hover:ring-accent active:scale-[0.97] active:duration-75`}
      >
        <span className="block truncate text-xs font-bold">{session.courseCode}</span>
        <span className="mt-1 block truncate text-xs capitalize">{session.component}</span>
        <span className="mt-1 block truncate text-xs font-semibold tabular-nums">
          {session.startTime}–{session.endTime}
        </span>
        <span className="mt-1 block truncate text-xs">{session.room}</span>
      </button>
      {open && (
        <Dialog labelledBy={titleId} onClose={() => setOpen(false)} placement="floating">
          <PanelHeader
            titleId={titleId}
            title={
              <>
                <span className="text-accent tabular-nums">{session.courseCode} ·</span>{" "}
                {session.courseName}
              </>
            }
            context={
              <span className="inline-flex items-center gap-1.5 capitalize">
                <span
                  aria-hidden="true"
                  className={`${componentStyle.marker} size-2 shrink-0 rounded-full`}
                />
                {session.component} · Session {session.sessionNumber}
              </span>
            }
            closeLabel="Close session details"
          />
          <PanelBody>
            <PanelSection label="Meeting time">
              <div
                className={`${cardStyle} rounded-lg border border-neutral-200 border-l-4 px-4 py-4 motion-safe:animate-rise`}
              >
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Icon name="calendar" className="size-4 shrink-0 text-muted" />
                  {weekdays[session.day]}
                </p>
                <p className="mt-1.5 text-2xl leading-tight min-[380px]:text-3xl font-semibold tracking-tight tabular-nums">
                  <time>{session.startTime}</time>
                  <span className="text-muted">–</span>
                  <time>{session.endTime}</time>
                </p>
                {duration && (
                  <p className="mt-1.5 flex items-center gap-2 text-sm text-muted tabular-nums">
                    <Icon name="clock" className="size-4 shrink-0" />
                    {duration}
                  </p>
                )}
              </div>
            </PanelSection>
            <PanelSection title="Details">
              <DetailRows>
                <DetailRow label={<RowLabel icon="location">Room</RowLabel>}>
                  {session.room}
                </DetailRow>
                <DetailRow label={<RowLabel icon="users">Group</RowLabel>}>
                  <span className="tabular-nums">{session.groupNumber}</span>
                </DetailRow>
                <DetailRow label={<RowLabel icon="person">Instructor</RowLabel>}>
                  {session.instructor ?? (
                    <span className="font-normal text-muted">Not recorded</span>
                  )}
                </DetailRow>
              </DetailRows>
            </PanelSection>
          </PanelBody>
        </Dialog>
      )}
    </>
  );
}
