import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { advisorEventsQuery } from "../../../shared/api/events";
import type { HallBooking } from "../../../shared/api/halls";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import {
  fieldInput,
  detailLabel,
  glassButton,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import {
  RoomApiError,
  roomErrorMessage,
  type AvailableRoom,
  type RoomReservation,
} from "../../../shared/api/rooms";
import { useReserveRoom } from "../queries";
import { roomDateTimeRange } from "../time";

export type RoomSelection = {
  room: AvailableRoom;
  startsAt: string;
  endsAt: string;
  attendance: number;
};
export function BookingDialog({
  selection,
  purpose,
  setPurpose,
  onClose,
  onDone,
  onStale,
  requestHall,
  hallAdvisorId,
  initialEventId,
}: {
  selection: RoomSelection;
  purpose: string;
  setPurpose: (value: string) => void;
  onClose: () => void;
  onDone: (record: RoomReservation) => void;
  onStale: () => void;
  requestHall?: (body: HallBooking) => Promise<void>;
  hallAdvisorId?: string | undefined;
  initialEventId?: string | undefined;
}) {
  const mutation = useReserveRoom();
  const events = useQuery({ ...advisorEventsQuery(hallAdvisorId ?? ""), enabled: !!hallAdvisorId });
  const [eventId, setEventId] = useState(initialEventId ?? "");
  const busy = useRef(false),
    request = useRef<{ fingerprint: string; key: string } | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [blocked, setBlocked] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [purposeError, setPurposeError] = useState("");
  const eligibleEvents =
    events.data?.items.filter((item) => item.booking.actions.canRequestHall) ?? [];
  const selectedEvent = events.data?.items.find((item) => item.id === eventId);
  const unavailableEvent =
    !!eventId &&
    !uncertain &&
    !events.isPending &&
    (events.isError || !selectedEvent?.booking.actions.canRequestHall);
  const waitingForEvent = !!eventId && events.isPending;
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || blocked || unavailableEvent || waitingForEvent) return;
    if (!purpose.trim() || purpose.trim().length > 500) {
      setPurposeError("Enter a purpose of up to 500 characters.");
      return;
    }
    if (Date.parse(selection.startsAt) <= Date.now()) {
      setError("This start time has passed. Choose another time.");
      setBlocked(true);
      onStale();
      return;
    }
    const fields = {
      roomId: selection.room.id,
      startsAt: selection.startsAt,
      endsAt: selection.endsAt,
      purpose: purpose.trim(),
      attendance: selection.attendance,
      ...(requestHall && eventId ? { eventId } : {}),
    };
    const fingerprint = JSON.stringify(fields);
    if (!request.current || request.current.fingerprint !== fingerprint) {
      try {
        request.current = { fingerprint, key: crypto.randomUUID() };
      } catch {
        setError("Could not prepare a safe booking request. Reload this page and try again.");
        return;
      }
    }
    const body: HallBooking = { ...fields, requestKey: request.current.key };
    busy.current = true;
    setPending(true);
    setError("");
    setPurposeError("");
    try {
      if (requestHall) await requestHall(body);
      else {
        const record = await mutation.mutateAsync(body);
        onDone(record);
      }
    } catch (failure) {
      const ambiguous =
        !(failure instanceof RoomApiError) || failure.status >= 500 || failure.status < 400;
      setUncertain(ambiguous);
      setError(
        roomErrorMessage(
          failure,
          requestHall
            ? "We couldn’t confirm the result. Retry safely or check My hall requests."
            : "We couldn’t confirm the result. Retry safely or check My reservations.",
        ),
      );
      if (failure instanceof RoomApiError && failure.status === 409) {
        setBlocked(true);
        onStale();
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy="room-booking-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-lg"
    >
      <h2 id="room-booking-title" className="text-xl font-semibold">
        {requestHall ? "Request" : "Reserve"} {selection.room.code}
      </h2>
      <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">Location</dt>
          <dd className="break-words">
            {selection.room.code} · Building {selection.room.building}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Attendance</dt>
          <dd>
            {selection.attendance} {selection.attendance === 1 ? "person" : "people"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-muted">Cairo date and time</dt>
          <dd>{roomDateTimeRange(selection.startsAt, selection.endsAt)}</dd>
        </div>
      </dl>
      {requestHall && (
        <p className="mt-4 text-sm text-muted">
          Staff approval is required. A pending request does not reserve the hall and counts toward
          your booking limit.
        </p>
      )}
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
        {hallAdvisorId && (
          <div>
            <label htmlFor="hall-event" className={detailLabel}>
              Attach an event (optional)
            </label>
            <select
              id="hall-event"
              className={fieldInput}
              value={eventId}
              disabled={pending || uncertain}
              aria-invalid={unavailableEvent}
              aria-describedby="hall-event-help"
              onChange={(event) => setEventId(event.target.value)}
            >
              <option value="">No event</option>
              {eventId && !eligibleEvents.some((item) => item.id === eventId) && (
                <option value={eventId} disabled>
                  {selectedEvent?.title ?? "Linked event"}
                </option>
              )}
              {eligibleEvents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
            <div id="hall-event-help" className="mt-1 text-xs text-muted">
              {events.isPending ? (
                <p role="status">Loading your events…</p>
              ) : events.isError ? (
                <p>
                  Could not load your events.{" "}
                  <button
                    type="button"
                    className="min-h-11 underline"
                    onClick={() => void events.refetch()}
                  >
                    Try again
                  </button>
                </p>
              ) : unavailableEvent ? (
                <p role="alert">
                  That event is unavailable or already has a pending request or confirmed hall.
                  Choose another event or select No event.
                </p>
              ) : !eligibleEvents.length && !uncertain ? (
                <p>No events are available to attach. Use Events in Room booking to create one.</p>
              ) : (
                <p>The hall is confirmed for the event after staff approval.</p>
              )}
            </div>
          </div>
        )}
        <div>
          <label htmlFor="room-purpose" className={detailLabel}>
            Purpose
          </label>
          <textarea
            id="room-purpose"
            className={fieldInput}
            rows={3}
            maxLength={500}
            required
            readOnly={uncertain}
            disabled={pending}
            value={purpose}
            onChange={(event) => {
              setPurpose(event.target.value);
              setPurposeError("");
            }}
            aria-invalid={Boolean(purposeError)}
            aria-describedby={purposeError ? "room-purpose-error" : "room-purpose-help"}
          />
          <p id="room-purpose-help" className="mt-1 text-xs text-muted">
            For example, a group assignment or project meeting.
          </p>
          {purposeError && (
            <p id="room-purpose-error" role="alert" className="mt-1 text-sm text-red-800">
              {purposeError}
            </p>
          )}
        </div>
        {error && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
          >
            <p>{error}</p>
            {uncertain && (
              <p className="mt-2">
                Retrying keeps the same request and cannot create a duplicate{" "}
                {requestHall ? "hall request" : "booking"}.
              </p>
            )}
            <Link
              to={requestHall ? "/rooms/hall-requests" : "/rooms/reservations"}
              className="mt-2 inline-flex min-h-11 items-center font-semibold underline"
            >
              {requestHall ? "Check My hall requests" : "Check My reservations"}
            </Link>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            {blocked ? "Choose another time" : "Close"}
          </DialogClose>
          <button
            type="submit"
            className={`${primaryButton} aria-disabled:cursor-wait aria-disabled:opacity-60 aria-disabled:active:scale-100`}
            disabled={blocked || unavailableEvent || waitingForEvent}
            aria-disabled={pending || blocked || unavailableEvent || waitingForEvent}
          >
            {pending && <span className={spinner} aria-hidden="true" />}
            {pending
              ? requestHall
                ? "Submitting…"
                : "Reserving…"
              : uncertain
                ? requestHall
                  ? "Retry hall request"
                  : "Retry reservation"
                : requestHall
                  ? "Submit hall request"
                  : "Confirm reservation"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
