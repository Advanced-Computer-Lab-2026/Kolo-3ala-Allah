import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  advisorEventQuery,
  eventQueryKey,
  scheduleEvent,
  type AdvisorEvent,
} from "../../shared/api/events";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import { notify } from "../../shared/ui/messages";
import { glassButton, primaryButton } from "../../shared/ui/styles";
import { roomDateTimeRange } from "../rooms/time";
import { EventTimeFields, eventTimeDraft, eventTimeWindow } from "./EventTimeFields";

const radio =
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors duration-150 hover:bg-wash has-checked:border-accent has-checked:bg-wash motion-reduce:transition-none";

export function ScheduleDialog({
  userId,
  event,
  onClose,
}: {
  userId: string;
  event: AdvisorEvent;
  onClose: () => void;
}) {
  const cache = useQueryClient();
  const [time, setTime] = useState(() => eventTimeDraft(event.startsAt, event.endsAt));
  const [hall, setHall] = useState<"re-request" | "release">("re-request");
  const [error, setError] = useState("");
  const booking = event.booking;
  const active = booking.status === "pending" || booking.status === "confirmed";
  const slot = booking.reservation ?? booking.request;
  const roomCode = slot?.roomCode ?? "the hall";
  const mutation = useMutation({
    mutationFn: (window: { startsAt: string; endsAt: string } | null) =>
      scheduleEvent(event.id, {
        startsAt: window?.startsAt ?? null,
        endsAt: window?.endsAt ?? null,
        hall: window ? hall : "release",
      }),
    retry: false,
    onSuccess: (saved) => {
      cache.setQueryData(advisorEventQuery(userId, saved.id).queryKey, saved);
      void cache.invalidateQueries({ queryKey: eventQueryKey });
      void cache.invalidateQueries({ queryKey: ["rooms"] });
      notify.success(
        !saved.startsAt
          ? "Event time cleared."
          : saved.booking.status === "pending" && active && hall === "re-request"
            ? `Event moved. ${roomCode} was requested again for staff approval.`
            : "Event time saved.",
      );
      onClose();
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const window = eventTimeWindow(time);
    if (window && "error" in window) {
      setError(window.error);
      return;
    }
    if (!window) {
      setError("Enter a date, a start time and an end time, or clear the time.");
      return;
    }
    mutation.mutate(window);
  }
  return (
    <Dialog
      labelledBy="event-schedule-title"
      onClose={onClose}
      dismissible={!mutation.isPending}
      className="max-w-lg"
    >
      <h2 id="event-schedule-title" className="text-xl font-semibold">
        {event.startsAt ? "Change event time" : "Set event time"}
      </h2>
      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        <fieldset>
          <legend className="sr-only">Time in Cairo</legend>
          <EventTimeFields
            idPrefix="event-schedule"
            value={time}
            disabled={mutation.isPending}
            errorId={error ? "event-schedule-error" : undefined}
            onChange={(value) => {
              setTime(value);
              setError("");
            }}
          />
          <p className="mt-2 text-xs text-muted">Times are in Cairo.</p>
        </fieldset>
        {active && slot && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-ink">
              {roomCode} is {booking.status === "confirmed" ? "reserved" : "requested"} for{" "}
              {roomDateTimeRange(slot.startsAt, slot.endsAt)}
            </legend>
            <label className={radio}>
              <input
                type="radio"
                name="event-hall"
                className="mt-1 size-4 accent-accent"
                checked={hall === "re-request"}
                onChange={() => setHall("re-request")}
              />
              <span className="text-sm">
                <span className="block font-semibold">Request {roomCode} at the new time</span>
                <span className="text-muted">
                  {booking.status === "confirmed"
                    ? "The current reservation is cancelled and a new request goes to staff for approval."
                    : "The pending request is replaced by one for the new time."}
                </span>
              </span>
            </label>
            <label className={radio}>
              <input
                type="radio"
                name="event-hall"
                className="mt-1 size-4 accent-accent"
                checked={hall === "release"}
                onChange={() => setHall("release")}
              />
              <span className="text-sm">
                <span className="block font-semibold">Release the hall</span>
                <span className="text-muted">You can request another hall afterwards.</span>
              </span>
            </label>
          </fieldset>
        )}
        {(error || mutation.error) && (
          <p id="event-schedule-error" role="alert" className="text-sm text-danger wrap-anywhere">
            {error || mutation.error?.message}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {event.startsAt && (
            <button
              type="button"
              className={`${glassButton} mr-auto`}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(null)}
            >
              Clear time
            </button>
          )}
          <div className="ml-auto flex flex-wrap gap-3">
            <DialogClose className={glassButton} disabled={mutation.isPending}>
              Close
            </DialogClose>
            <button type="submit" className={primaryButton} disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save time"}
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
