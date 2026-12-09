import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  inspectRoomAvailability,
  setRoomReservationPermissions,
  type ReservationPermissionInput,
} from "../../../shared/api/staff-rooms";
import { fieldInput } from "../../../shared/ui/styles";
import { useRef, useState, type FormEvent } from "react";
import type { StaffRoom } from "../../../shared/api/staff-rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { glassButton, primaryButton, spinner } from "../../../shared/ui/styles";
import { useReviewStaffRoom } from "../staff-queries";
import { distinctRoomLabels, weekDays } from "../staff-time";
import { StaffRoomError } from "./StaffRoomError";
export function ReviewRoomDialog({
  room,
  initialDate,
  onClose,
  onDone,
}: {
  room: StaffRoom;
  initialDate?: string;
  onClose: () => void;
  onDone: (mode: ReservationPermissionInput["mode"]) => void;
}) {
  const mutation = useReviewStaffRoom(),
    busy = useRef(false),
    [verified, setVerified] = useState(Boolean(room.reviewedAt)),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const cache = useQueryClient();
  const [mode, setMode] = useState<ReservationPermissionInput["mode"]>(
    room.reservationMode ?? "all-free",
  );
  const [hours, setHours] = useState(room.reservationHours ?? []);
  const [date, setDate] = useState(
    initialDate ??
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
  );
  const availability = useQuery({
    queryKey: ["rooms", "inspection", room.id, date],
    queryFn: ({ signal }) => inspectRoomAvailability(room.id, date, signal),
    enabled: Boolean(date),
    retry: false,
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || !verified) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      if (mode === "all-free" && room.locationType !== "lecture-hall")
        await mutation.mutateAsync({ id: room.id, revision: room.revision });
      else
        await setRoomReservationPermissions(room.id, {
          revision: room.revision,
          mode,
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
        <div>
          <dt className="text-muted">Opening hours · Cairo</dt>
          <dd>
            <ul>
              {room.openingHours.map((hour, index) => (
                <li key={index}>
                  {weekDays[hour.day]} {hour.startTime}–{hour.endTime}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      <section className="mt-4 space-y-3" aria-label="Calculated availability">
        <label className="block text-sm">
          Inspect a Cairo date
          <input
            type="date"
            className={fieldInput}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <p className="text-sm text-muted">
          Physical opening hours minus published teaching, confirmed bookings and closures. Free
          time can change before booking.
        </p>
        {date && availability.isPending && <p role="status">Calculating free time…</p>}
        <StaffRoomError error={availability.error} />
        {availability.isError && (
          <button type="button" className={glassButton} onClick={() => void availability.refetch()}>
            Retry calculation
          </button>
        )}
        {availability.data && (
          <ul className="text-sm">
            {availability.data.intervals.length ? (
              availability.data.intervals.map((range) => (
                <li key={range.startsAt}>
                  {[range.startsAt, range.endsAt]
                    .map((instant) =>
                      new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Africa/Cairo",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(instant)),
                    )
                    .join("–")}{" "}
                  · Cairo
                </li>
              ))
            ) : (
              <li>No free time on this date.</li>
            )}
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
            <legend className="text-sm">Repeats weekly in Africa/Cairo</legend>
            {hours.map((hour, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <label className="text-sm">
                  Day
                  <select
                    disabled={pending}
                    className={fieldInput}
                    value={hour.day}
                    onChange={(event) =>
                      setHours(
                        hours.map((value, i) =>
                          i === index ? { ...value, day: Number(event.target.value) } : value,
                        ),
                      )
                    }
                  >
                    {weekDays.map((day, i) => (
                      <option key={i} value={i}>
                        {day}
                      </option>
                    ))}
                  </select>
                </label>
                {(["startTime", "endTime"] as const).map((key) => (
                  <label key={key} className="text-sm">
                    {key === "startTime" ? "From" : "Until"}
                    <input
                      required
                      disabled={pending}
                      type="time"
                      className={fieldInput}
                      value={hour[key]}
                      onChange={(event) =>
                        setHours(
                          hours.map((value, i) =>
                            i === index ? { ...value, [key]: event.target.value } : value,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className={glassButton}
                  disabled={pending}
                  aria-label={`Remove interval ${index + 1}`}
                  onClick={() => setHours(hours.filter((_, i) => i !== index))}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className={glassButton}
              disabled={pending || hours.length >= 70}
              onClick={() => setHours([...hours, { day: 0, startTime: "09:00", endTime: "17:00" }])}
            >
              Add weekly interval
            </button>
          </fieldset>
        )}
        {room.locationType === "lecture-hall" && (
          <p className="text-sm text-muted">
            Hall requests require an active advisor and staff approval.
          </p>
        )}
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="checkbox"
            required
            checked={verified}
            disabled={pending}
            onChange={(event) => setVerified(event.target.checked)}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          I verified these details and physical opening hours.
        </label>
        <StaffRoomError error={error} />
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Close
          </DialogClose>
          <button
            type="submit"
            className={`${primaryButton} aria-disabled:opacity-60`}
            disabled={!verified}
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
