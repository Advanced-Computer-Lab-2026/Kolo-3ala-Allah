import { useId, useRef, type KeyboardEvent } from "react";
import { Icon } from "../../../shared/ui/Icon";
import { glassButton } from "../../../shared/ui/styles";
import { calendarDateLabel, monthBounds, monthCells, monthLabel, moveMonth } from "../month";
import { shiftDate } from "../time";

export function RoomMonthCalendar({
  value,
  onChange,
  today,
  min = "2000-01-01",
  max = "2100-12-31",
  counts,
  busy = false,
  automaticResults = false,
}: {
  value: string;
  onChange: (date: string) => void;
  today: string;
  min?: string;
  max?: string;
  counts?: Readonly<Record<string, number>> | undefined;
  busy?: boolean;
  automaticResults?: boolean;
}) {
  const title = useId();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const clamp = (date: string) => (date < min ? min : date > max ? max : date);
  function select(date: string, focus = false) {
    const next = clamp(date);
    onChange(next);
    if (focus) requestAnimationFrame(() => buttons.current.get(next)?.focus());
  }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 1) % 7;
    const next =
      event.key === "ArrowRight"
        ? shiftDate(date, 1)
        : event.key === "ArrowLeft"
          ? shiftDate(date, -1)
          : event.key === "ArrowDown"
            ? shiftDate(date, 7)
            : event.key === "ArrowUp"
              ? shiftDate(date, -7)
              : event.key === "Home"
                ? shiftDate(date, -weekday)
                : event.key === "End"
                  ? shiftDate(date, 6 - weekday)
                  : event.key === "PageDown"
                    ? moveMonth(date, 1)
                    : event.key === "PageUp"
                      ? moveMonth(date, -1)
                      : null;
    if (next) {
      event.preventDefault();
      select(next, true);
    }
  }
  return (
    <section
      aria-labelledby={title}
      className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4"
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 id={title} aria-live="polite" className="text-base font-semibold text-ink">
          {monthLabel(value)}
        </h2>
        <div className="flex gap-1">
          <button
            type="button"
            className={glassButton}
            aria-label="Previous month"
            disabled={monthBounds(moveMonth(value, -1)).last < min}
            onClick={() => select(moveMonth(value, -1))}
          >
            <Icon name="chevronLeft" className="size-4" />
          </button>
          <button
            type="button"
            className={glassButton}
            disabled={today < min || today > max}
            onClick={() => select(today)}
          >
            Today
          </button>
          <button
            type="button"
            className={glassButton}
            aria-label="Next month"
            disabled={monthBounds(moveMonth(value, 1)).first > max}
            onClick={() => select(moveMonth(value, 1))}
          >
            <Icon name="chevronRight" className="size-4" />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto p-1" role="region" aria-label="Month dates" tabIndex={0}>
        <div className="min-w-[19.25rem]">
          <div className="grid grid-cols-7 text-center" aria-label="Days of the week">
            {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => (
              <span key={day} className="py-1.5 text-xs font-medium text-muted">
                {day}
              </span>
            ))}
          </div>
          <div
            className="grid grid-cols-7"
            role="group"
            aria-label="Choose a Cairo date"
            aria-busy={busy}
          >
            {monthCells(value).map((date, i) =>
              date ? (
                <button
                  key={date}
                  type="button"
                  ref={(node) => {
                    if (node) buttons.current.set(date, node);
                    else buttons.current.delete(date);
                  }}
                  tabIndex={date === value ? 0 : -1}
                  aria-pressed={date === value}
                  aria-current={date === today ? "date" : undefined}
                  aria-label={`${calendarDateLabel(date)}${counts ? `, ${counts[date] ?? 0} ${(counts[date] ?? 0) === 1 ? "reservation" : "reservations"}` : ""}`}
                  disabled={date < min || date > max}
                  onClick={() => select(date)}
                  onKeyDown={(event) => keyboard(event, date)}
                  className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-md border text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-35 ${date === value ? "border-accent bg-accent text-white" : "border-transparent text-ink hover:border-line hover:bg-wash"}`}
                >
                  <span className={date === today ? "font-bold underline underline-offset-4" : ""}>
                    {Number(date.slice(-2))}
                  </span>
                  {counts && (counts[date] ?? 0) > 0 && (
                    <span className="text-[10px] leading-tight">{counts[date]}</span>
                  )}
                </button>
              ) : (
                <span key={`blank-${i}`} aria-hidden="true" />
              ),
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted">
        Cairo dates · Use arrow keys to choose a day.
        {counts
          ? " Numbers show reservations in this view."
          : automaticResults
            ? " Availability updates when you change selections."
            : " Select a day, then search for rooms."}
        <span className="block sm:hidden">Scroll the dates horizontally if needed.</span>
      </p>
    </section>
  );
}
