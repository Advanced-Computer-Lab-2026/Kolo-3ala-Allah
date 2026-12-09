import { useMemo, useState } from "react";
import type { AvailableRoom, RoomPolicy } from "../../../shared/api/rooms";
import { fieldInput, detailLabel, primaryButton } from "../../../shared/ui/styles";
import { roomStartOptions, roomTime, durationLabel } from "../time";
import type { RoomSelection } from "./BookingDialog";

export function RoomResult({
  room,
  duration,
  attendance,
  policy,
  now,
  disabled,
  onSelect,
  hall = false,
}: {
  hall?: boolean;
  room: AvailableRoom;
  duration: number;
  attendance: number;
  policy: RoomPolicy;
  now: number;
  disabled: boolean;
  onSelect: (selection: RoomSelection) => void;
}) {
  const [start, setStart] = useState("");
  const options = useMemo(
    () => roomStartOptions(room.intervals, duration, policy.incrementMinutes, now),
    [room.intervals, duration, policy.incrementMinutes, now],
  );
  const available = options.includes(start);
  return (
    <article
      className="grid min-w-0 gap-4 border-b border-line py-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]"
      aria-labelledby={`room-${room.id}`}
    >
      <div className="min-w-0">
        <h2 id={`room-${room.id}`} className="break-words text-lg font-semibold">
          {room.code}
        </h2>
        <p className="mt-1 break-words text-sm text-muted">
          Building {room.building} · Up to {room.capacity} people
        </p>
        {room.facilities.length > 0 && (
          <p className="mt-2 break-words text-sm">{room.facilities.join(" · ")}</p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Available:{" "}
          {room.intervals
            .map((interval) => `${roomTime(interval.startsAt)}–${roomTime(interval.endsAt)}`)
            .join("; ")}
        </p>
      </div>
      <div className="min-w-0">
        <label htmlFor={`room-start-${room.id}`} className={detailLabel}>
          Start time for {room.code} (Cairo)
        </label>
        <select
          id={`room-start-${room.id}`}
          className={fieldInput}
          value={start}
          onChange={(event) => setStart(event.target.value)}
          disabled={disabled || options.length === 0}
        >
          <option value="">Choose a start time</option>
          {start && !available && (
            <option value={start} disabled>
              {Date.parse(start) <= now
                ? "Selected time has passed"
                : "Selected time is no longer available"}
            </option>
          )}
          {options.map((value) => (
            <option key={value} value={value}>
              {roomTime(value)}
            </option>
          ))}
        </select>
        {options.length === 0 && (
          <p className="mt-2 text-sm text-muted">
            No future start times remain. Refresh availability.
          </p>
        )}
        <button
          type="button"
          className={`${primaryButton} mt-3 w-full`}
          disabled={disabled || !available}
          onClick={() =>
            onSelect({
              room,
              startsAt: start,
              endsAt: new Date(Date.parse(start) + duration * 60000).toISOString(),
              attendance,
            })
          }
        >
          {hall ? "Request" : "Reserve"} {room.code}
        </button>
        <p className="mt-2 text-xs text-muted">
          {durationLabel(duration)} · {attendance} {attendance === 1 ? "person" : "people"}
        </p>
      </div>
    </article>
  );
}
