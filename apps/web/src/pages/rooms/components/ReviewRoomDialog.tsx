import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  inspectWeeklyRoomAvailability,
  setRoomReservationPermissions,
  type ReservationPermissionInput,
} from "../../../shared/api/staff-rooms";
import { fieldInput } from "../../../shared/ui/styles";
import { useRef, useState, type FormEvent } from "react";
import type { StaffRoom } from "../../../shared/api/staff-rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { glassButton, primaryButton, spinner } from "../../../shared/ui/styles";

import { distinctRoomLabels, weekDays } from "../staff-time";
import { StaffRoomError } from "./StaffRoomError";
export function ReviewRoomDialog({
  room,

  onClose,
  onDone,
}: {
  room: StaffRoom;
  initialDate?: string;
  onClose: () => void;
  onDone: (mode: ReservationPermissionInput["mode"]) => void;
}) {
  const busy = useRef(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const cache = useQueryClient();
  const [mode, setMode] = useState<ReservationPermissionInput["mode"]>(
    room.bookable ? (room.reservationMode ?? "all-free") : "all-free",
  );
  const [hours, setHours] = useState(room.reservationHours ?? []);
  const availability = useQuery({
    queryKey: ["rooms", "weekly-inspection", room.id],
    queryFn: ({ signal }) => inspectWeeklyRoomAvailability(room.id, signal),
    retry: false,
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || !availability.data) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await setRoomReservationPermissions(room.id, {
        revision: room.revision,
        mode,
        scheduleDerived: true,
        hours: mode === "selected-weekly" ? hours : [],
      });
      await cache.invalidateQueries({ queryKey: ["rooms"] });
      onDone(mode);
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy="review-room-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-lg"
    >
      <h2 id="review-room-title" className="break-words text-xl font-semibold">
        Availability and permissions · {room.code}
      </h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-muted">Location and capacity</dt>
          <dd className="break-words">
            {room.building} · {room.capacity} people
          </dd>
        </div>
        <div>
          <dt className="text-muted">Facilities</dt>
          <dd className="break-words">{room.facilities.join(" · ") || "None recorded"}</dd>
        </div>
        <div>
          <dt className="text-muted">Teaching-room labels</dt>
          <dd className="break-words">{distinctRoomLabels(room).join(" · ")}</dd>
        </div>
      </dl>
      <section className="mt-4 space-y-3" aria-label="Calculated weekly availability">
        <p className="text-sm text-muted">
          Weekly free periods within 08:00–18:00 Cairo, excluding published lessons in the booking
          window. Each booking also checks its date for lessons, reservations and closures.
        </p>
        {availability.isPending && <p role="status">Calculating free time…</p>}
        <StaffRoomError error={availability.error} />
        {availability.isError && (
          <button type="button" className={glassButton} onClick={() => void availability.refetch()}>
            Retry calculation
          </button>
        )}
        {availability.data && (
          <ul className="space-y-2 text-sm">
            {weekDays.map((day, index) => (
              <li key={day}>
                <span className="font-semibold">{day}: </span>
                {availability.data.intervals
                  .filter((free) => free.day === index)
                  .map((free) => `${free.startTime}–${free.endTime}`)
                  .join(", ") || "No free time"}
              </li>
            ))}
          </ul>
        )}
      </section>
      <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
        <label className="block text-sm">
          Reservation permissions
          <select
            className={fieldInput}
            disabled={pending}
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
          >
            <option value="closed">Closed to new bookings</option>
            <option value="all-free">All free time within opening hours</option>
            <option value="selected-weekly">Selected weekly hours</option>
          </select>
        </label>
        {mode === "selected-weekly" && (
          <fieldset className="space-y-3">
            <legend className="text-sm">Select free periods; shorten their times if needed</legend>
            {availability.data?.intervals.map((free, index) => {
              const selected = hours.find(
                (hour) =>
                  hour.day === free.day &&
                  hour.startTime >= free.startTime &&
                  hour.endTime <= free.endTime,
              );
              return (
                <div key={index} className="space-y-2 border-b border-line pb-3">
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="size-5"
                      disabled={pending}
                      checked={Boolean(selected)}
                      onChange={(event) =>
                        setHours(
                          event.target.checked
                            ? [...hours, free]
                            : hours.filter((hour) => hour !== selected),
                        )
                      }
                    />
                    {weekDays[free.day]} {free.startTime}–{free.endTime}
                  </label>
                  {selected && (
                    <div className="grid grid-cols-2 gap-3">
                      {(["startTime", "endTime"] as const).map((key) => (
                        <label key={key} className="text-sm">
                          {key === "startTime" ? "From" : "Until"}
                          <input
                            className={fieldInput}
                            type="time"
                            required
                            min={free.startTime}
                            max={free.endTime}
                            disabled={pending}
                            value={selected[key]}
                            onChange={(event) =>
                              setHours(
                                hours.map((hour) =>
                                  hour === selected ? { ...hour, [key]: event.target.value } : hour,
                                ),
                              )
                            }
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </fieldset>
        )}
        {room.locationType === "lecture-hall" && (
          <p className="text-sm text-muted">
            Hall requests require an active advisor or club head and staff approval.
          </p>
        )}
        <StaffRoomError error={error} />
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Close
          </DialogClose>
          <button
            type="submit"
            className={`${primaryButton} aria-disabled:opacity-60`}
            disabled={
              pending || !availability.data || (mode === "selected-weekly" && !hours.length)
            }
            aria-disabled={pending}
          >
            {pending && <span className={spinner} aria-hidden="true" />}
            {pending ? "Saving…" : mode === "all-free" ? "Enable booking" : "Save permissions"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
