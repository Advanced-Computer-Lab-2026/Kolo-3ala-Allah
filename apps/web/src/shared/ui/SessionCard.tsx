import type { CSSProperties } from "react";
import type { CalendarSession } from "../api/schedules";
import { sessionComponentStyles } from "./styles";

export function SessionCard({
  session,
  style,
}: {
  session: CalendarSession;
  style?: CSSProperties;
}) {
  return (
    <article
      style={style}
      tabIndex={style ? 0 : undefined}
      aria-label={`${session.courseCode}, ${session.courseName}, ${session.component}, ${session.startTime} to ${session.endTime}, ${session.room}, group ${session.groupNumber}`}
      className={`${sessionComponentStyles[session.component].card} min-w-0 overflow-auto rounded-xl border border-white/80 border-l-4 px-3 py-3 leading-relaxed shadow-sm`}
    >
      <div className="flex flex-wrap items-start justify-between gap-1">
        <h3 className="text-xs font-bold">{session.courseCode}</h3>
        <span className="rounded-md border border-current/20 px-1 py-0.5 text-[9px] font-semibold uppercase">
          {session.component}
        </span>
      </div>
      <p className="mt-1 text-[11px] font-medium leading-snug">{session.courseName}</p>
      <p className="mt-2 text-[10px] font-semibold tabular-nums">
        {session.startTime}–{session.endTime}
      </p>
      <p className="mt-1 text-[10px]">
        {session.room} · Group {session.groupNumber}
      </p>
      {session.instructor && <p className="mt-1 text-[10px] opacity-80">{session.instructor}</p>}
    </article>
  );
}
