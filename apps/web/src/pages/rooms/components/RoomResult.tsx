import { useMemo, useState } from "react";
import type { AvailableRoom, RoomPolicy } from "../../../shared/api/rooms";
import {
  contentPanel,
  fieldInput,
  detailLabel,
  primaryButton,
  subsectionHeading,
} from "../../../shared/ui/styles";
import { roomSlotTime, roomStartOptions } from "../time";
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
      className={`${contentPanel} mt-2 min-w-0 space-y-3 p-3 sm:p-4`}
      aria-labelledby={`room-${room.id}`}
    >
      <div className="min-w-0">
        <h3 id={`room-${room.id}`} className={`${subsectionHeading} wrap-anywhere`}>
          {room.code}
        </h3>
        <p className="mt-1 break-words text-sm text-muted">
          Building {room.building} · Up to {room.capacity} people
        </p>
        {room.facilities.length > 0 && (
          <p className="mt-2 break-words text-sm">{room.facilities.join(" · ")}</p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Available:{" "}
          {room.intervals
            .map(
              (interval) => `${roomSlotTime(interval.startsAt)}–${roomSlotTime(interval.endsAt)}`,
            )
            .join("; ")}
        </p>
      </div>
      <div className="min-w-0 border-t border-line pt-3">
        <label htmlFor={`room-start-${room.id}`} className={detailLabel}>
          Start time for {room.code}
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <select
            id={`room-start-${room.id}`}
            className={`${fieldInput} min-w-0 flex-1 sm:min-w-48`}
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
                {roomSlotTime(value)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={primaryButton}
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
        </div>
        {options.length === 0 && (
          <p className="mt-2 text-sm text-muted">
            No future start times remain. Refresh availability.
          </p>
        )}
      </div>
    </article>
  );
}
