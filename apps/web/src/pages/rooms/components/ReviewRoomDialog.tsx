import { useRef, useState, type FormEvent } from "react";
import type { StaffRoom } from "../../../shared/api/staff-rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { glassButton, primaryButton, spinner } from "../../../shared/ui/styles";
import { useReviewStaffRoom } from "../staff-queries";
import { distinctRoomLabels, weekDays } from "../staff-time";
import { StaffRoomError } from "./StaffRoomError";

export function ReviewRoomDialog({
  room,
  onClose,
  onDone,
}: {
  room: StaffRoom;
  onClose: () => void;
  onDone: () => void;
}) {
  const mutation = useReviewStaffRoom(),
    busy = useRef(false),
    [verified, setVerified] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || !verified) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await mutation.mutateAsync({ id: room.id, revision: room.revision });
      onDone();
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
        Review {room.code}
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
      <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="checkbox"
            required
            checked={verified}
            disabled={pending}
            onChange={(event) => setVerified(event.target.checked)}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          I verified these details and opening hours. Enable this room for student bookings.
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
            {pending ? "Enabling…" : "Enable booking"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
