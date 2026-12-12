import { cairoWallInstants } from "../rooms/staff-time";
import { detailLabel, fieldInput } from "../../shared/ui/styles";

export type EventTimeDraft = { date: string; start: string; end: string };

const wall = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function wallParts(instant: string) {
  const parts = wall.formatToParts(new Date(instant));
  const get = (key: string) => parts.find((part) => part.type === key)!.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

export function eventTimeDraft(startsAt?: string | null, endsAt?: string | null): EventTimeDraft {
  if (!startsAt || !endsAt) return { date: "", start: "", end: "" };
  const start = wallParts(startsAt);
  return { date: start.date, start: start.time, end: wallParts(endsAt).time };
}

/** Converts Cairo wall time to UTC instants, or explains what is missing. */
export function eventTimeWindow(
  draft: EventTimeDraft,
): { startsAt: string; endsAt: string } | { error: string } | null {
  if (!draft.date && !draft.start && !draft.end) return null;
  if (!draft.date || !draft.start || !draft.end)
    return { error: "Enter a date, a start time and an end time." };
  const startsAt = cairoWallInstants(`${draft.date}T${draft.start}`)[0];
  const endsAt = cairoWallInstants(`${draft.date}T${draft.end}`).at(-1);
  if (!startsAt || !endsAt) return { error: "That time does not exist in Cairo on this date." };
  if (Date.parse(endsAt) <= Date.parse(startsAt))
    return { error: "The event must end after it starts." };
  return { startsAt, endsAt };
}

export function EventTimeFields({
  idPrefix,
  value,
  onChange,
  disabled,
  errorId,
}: {
  idPrefix: string;
  value: EventTimeDraft;
  onChange: (value: EventTimeDraft) => void;
  disabled?: boolean;
  errorId?: string | undefined;
}) {
  const field = (key: keyof EventTimeDraft, label: string, type: "date" | "time") => (
    <div className="min-w-0">
      <label className={detailLabel} htmlFor={`${idPrefix}-${key}`}>
        {label}
      </label>
      <input
        id={`${idPrefix}-${key}`}
        type={type}
        step={type === "time" ? 300 : undefined}
        className={`${fieldInput} text-base`}
        value={value[key]}
        readOnly={disabled}
        aria-describedby={errorId}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })}
      />
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="col-span-2 sm:col-span-1">{field("date", "Date", "date")}</div>
      {field("start", "Starts", "time")}
      {field("end", "Ends", "time")}
    </div>
  );
}
