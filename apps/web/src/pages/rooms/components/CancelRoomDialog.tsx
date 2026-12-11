import { useEffect, useRef, useState, type FormEvent } from "react";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import {
  dangerButton,
  detailLabel,
  fieldInput,
  glassButton,
  spinner,
} from "../../../shared/ui/styles";
import { RoomApiError, roomErrorMessage, type RoomReservation } from "../../../shared/api/rooms";
import { useCancelRoomReservation } from "../queries";
import { roomDate, roomTime } from "../time";

export function CancelRoomDialog({
  reservation,
  onClose,
  onDone,
  onStale,
}: {
  reservation: RoomReservation;
  onClose: () => void;
  onDone: (record: RoomReservation) => void;
  onStale: () => void;
}) {
  const mutation = useCancelRoomReservation(),
    busy = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [reason, setReason] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [uncertain, setUncertain] = useState(false),
    [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || blocked) return;
    if (Date.parse(reservation.startsAt) <= Date.now()) {
      setError("This reservation has started and can no longer be cancelled.");
      setBlocked(true);
      onStale();
      return;
    }
    if (reason.trim().length > 500) {
      setError("Use a reason of up to 500 characters.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      onDone(await mutation.mutateAsync({ id: reservation.id, reason }));
    } catch (failure) {
      setError(
        roomErrorMessage(
          failure,
          "We couldn’t confirm the cancellation. Retry safely or refresh your reservations.",
        ),
      );
      setUncertain(
        !(failure instanceof RoomApiError) || failure.status >= 500 || failure.status < 400,
      );
      if (failure instanceof RoomApiError && [404, 409].includes(failure.status)) {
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
      labelledBy="cancel-room-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-lg"
    >
      <h2 id="cancel-room-title" className="text-xl font-semibold">
        Cancel reservation for {reservation.roomCode ?? "this room"}?
      </h2>
      <p className="mt-3 text-sm">
        {roomDate(reservation.startsAt)}
        <br />
        {roomTime(reservation.startsAt)}–{roomTime(reservation.endsAt)} · Cairo
      </p>
      <p className="mt-3 text-sm text-muted">
        This releases the space for other bookings. The reservation stays in your history.
      </p>
      <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
        <div>
          <label htmlFor="cancel-room-reason" className={detailLabel}>
            Reason (optional)
          </label>
          <textarea
            id="cancel-room-reason"
            className={fieldInput}
            rows={3}
            maxLength={500}
            disabled={pending}
            readOnly={uncertain}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        {error && (
          <p
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            {uncertain || blocked ? "Close" : "Keep reservation"}
          </DialogClose>
          <button
            type="submit"
            className={`${dangerButton} aria-disabled:cursor-wait aria-disabled:opacity-60 aria-disabled:active:scale-100`}
            disabled={blocked}
            aria-disabled={pending || blocked}
          >
            {pending && <span aria-hidden="true" className={spinner} />}
            {pending ? "Cancelling…" : "Cancel reservation"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
