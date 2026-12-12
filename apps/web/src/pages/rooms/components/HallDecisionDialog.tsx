import { useRef, useState } from "react";
import { type HallRequest } from "../../../shared/api/halls";
import { RoomApiError, roomErrorMessage } from "../../../shared/api/rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { fieldInput, glassButton, primaryButton } from "../../../shared/ui/styles";
import { useHallAction } from "../hall-queries";
import { roomDateTimeRange } from "../time";
import { StaffRoomError } from "./StaffRoomError";

export function HallDecisionDialog({
  record,
  action,
  onClose,
  onReload,
  onDone,
}: {
  record: HallRequest;
  action: "approve" | "reject" | "withdraw";
  onClose: () => void;
  onReload: () => void;
  onDone: (record: HallRequest) => void;
}) {
  const mutation = useHallAction(),
    busy = useRef(false);
  const [reason, setReason] = useState(""),
    [error, setError] = useState<unknown>(null),
    [blocked, setBlocked] = useState(false),
    [uncertain, setUncertain] = useState(false);
  return (
    <Dialog
      labelledBy="hall-decision-title"
      onClose={onClose}
      dismissible={!mutation.isPending}
      className="max-w-lg"
    >
      <h2 id="hall-decision-title" className="break-words text-xl font-semibold">
        {action === "approve" ? "Approve" : action === "reject" ? "Reject" : "Withdraw"}{" "}
        {record.roomCode} request
      </h2>
      <p className="mt-3 text-sm">{roomDateTimeRange(record.startsAt, record.endsAt)}</p>
      <p className="mt-3 text-sm text-muted">
        {action === "approve"
          ? "Approval confirms a reservation if eligibility, availability and booking limits still allow it."
          : "The request and its history will be retained."}
      </p>
      <form
        className="mt-5 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy.current || blocked || (action === "reject" && !reason.trim())) return;
          busy.current = true;
          setError(null);
          try {
            const result = await mutation.mutateAsync(
              action === "withdraw"
                ? { id: record.id, revision: record.revision, decision: "withdraw" }
                : {
                    id: record.id,
                    body:
                      action === "reject"
                        ? { revision: record.revision, decision: "reject", reason: reason.trim() }
                        : { revision: record.revision, decision: "approve" },
                  },
            );
            onDone(result);
          } catch (failure) {
            setError(failure);
            setBlocked(failure instanceof RoomApiError && [403, 404, 409].includes(failure.status));
            setUncertain(!(failure instanceof RoomApiError) || failure.status >= 500);
          } finally {
            busy.current = false;
          }
        }}
      >
        {action === "reject" && (
          <label className="block text-sm">
            Reason for rejection
            <textarea
              className={fieldInput}
              required
              maxLength={500}
              rows={3}
              disabled={mutation.isPending}
              readOnly={uncertain}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        )}
        <StaffRoomError
          error={
            error
              ? roomErrorMessage(error, "Could not save the hall decision. Please try again.")
              : null
          }
        />
        {uncertain && (
          <p className="text-sm text-muted">
            The outcome is uncertain. Retry the same action or reload the current request before
            making another decision.
          </p>
        )}
        {blocked && (
          <button type="button" className={glassButton} onClick={onReload}>
            Reload request
          </button>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={mutation.isPending}>
            Close
          </DialogClose>
          <button
            type="submit"
            className={primaryButton}
            disabled={blocked || mutation.isPending || (action === "reject" && !reason.trim())}
          >
            {mutation.isPending
              ? "Saving…"
              : action === "approve"
                ? "Approve request"
                : action === "reject"
                  ? "Reject request"
                  : "Withdraw request"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
