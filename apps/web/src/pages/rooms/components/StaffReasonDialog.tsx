import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import {
  dangerButton,
  detailLabel,
  fieldInput,
  glassButton,
  spinner,
} from "../../../shared/ui/styles";
import { RoomManagementError } from "../../../shared/api/room-conflicts";
import { StaffRoomError } from "./StaffRoomError";

export function StaffReasonDialog({
  title,
  description,
  actionLabel,
  onClose,
  onDone,
  action,
}: {
  title: string;
  description: ReactNode;
  actionLabel: string;
  onClose: () => void;
  onDone: () => void;
  action: (reason: string) => Promise<unknown>;
}) {
  const [reason, setReason] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null),
    [uncertain, setUncertain] = useState(false);
  const busy = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!reason.trim()) {
      setError("Enter a cancellation or removal reason.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await action(reason.trim());
      onDone();
    } catch (failure) {
      setError(failure);
      setUncertain(
        !(failure instanceof RoomManagementError) || failure.status >= 500 || failure.status < 400,
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy="staff-room-reason-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-lg"
    >
      <h2 id="staff-room-reason-title" className="break-words text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-3 break-words text-sm text-muted">{description}</div>
      <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
        <label className={detailLabel} htmlFor="staff-room-reason">
          Reason (required)
        </label>
        <textarea
          id="staff-room-reason"
          className={fieldInput}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          maxLength={500}
          rows={3}
          disabled={pending}
          readOnly={uncertain}
        />
        <StaffRoomError error={error} />
        {uncertain && (
          <p className="text-sm text-muted">
            The result is unknown. Retrying keeps the same target and reason; you can also close
            this dialog and refresh the list.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Keep unchanged
          </DialogClose>
          <button
            type="submit"
            className={`${dangerButton} aria-disabled:cursor-wait aria-disabled:opacity-60`}
            aria-disabled={pending}
          >
            {pending && <span className={spinner} aria-hidden="true" />}
            {pending ? "Saving…" : actionLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
