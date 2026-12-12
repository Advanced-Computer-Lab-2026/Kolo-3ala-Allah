import { useMemo, useRef, useState, type FormEvent } from "react";
import type { RoomBlock } from "../../../shared/api/staff-rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import { useCreateStaffBlock } from "../staff-queries";
import { cairoWallInstants } from "../staff-time";
import { roomDate, roomTime, roomTimeWithOffset } from "../time";
import { StaffRoomPicker } from "./StaffRoomPicker";
import { StaffRoomError } from "./StaffRoomError";
import { RoomManagementError } from "../../../shared/api/room-conflicts";

export function RoomBlockDialog({
  roomId,
  onClose,
  onDone,
}: {
  roomId: string;
  onClose: () => void;
  onDone: (block: RoomBlock) => void;
}) {
  const [room, setRoom] = useState(roomId),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [startChoice, setStartChoice] = useState(""),
    [endChoice, setEndChoice] = useState(""),
    [reason, setReason] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [uncertain, setUncertain] = useState(false);
  const request = useRef<{ fingerprint: string; key: string } | null>(null);
  const starts = useMemo(() => cairoWallInstants(start), [start]),
    ends = useMemo(() => cairoWallInstants(end), [end]);
  const startsAt =
      starts.length === 1 ? starts[0] : starts.includes(startChoice) ? startChoice : undefined,
    endsAt = ends.length === 1 ? ends[0] : ends.includes(endChoice) ? endChoice : undefined;
  const mutation = useCreateStaffBlock(),
    busy = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!room || !startsAt || !endsAt || !reason.trim()) {
      setError(
        "Choose a room, valid Cairo start/end times (including an offset for repeated times) and a reason.",
      );
      return;
    }
    if (Date.parse(endsAt) <= Date.parse(startsAt) || Date.parse(endsAt) <= Date.now()) {
      setError("The closure must end after it starts and in the future.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    const body = { roomId: room, startsAt, endsAt, reason: reason.trim() };
    const fingerprint = JSON.stringify(body);
    if (request.current?.fingerprint !== fingerprint)
      request.current = { fingerprint, key: crypto.randomUUID() };
    try {
      onDone(await mutation.mutateAsync({ ...body, requestKey: request.current.key }));
    } catch (failure) {
      setUncertain(
        !(failure instanceof RoomManagementError && failure.status >= 400 && failure.status < 500),
      );
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy="room-block-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-2xl"
    >
      <h2 id="room-block-title" className="text-xl font-semibold">
        Create a room closure
      </h2>
      <p className="mt-2 text-sm text-muted">
        Creating this closure automatically cancels overlapping future reservations and sends each
        organizer the closure reason. An ongoing reservation blocks the closure.
      </p>
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
        <StaffRoomPicker
          value={room}
          onChange={setRoom}
          label="Room to close"
          allOption="Choose an active room"
          activeOnly
          required
          disabled={pending || uncertain}
        />
        <fieldset className={filterGrid} disabled={pending || uncertain}>
          <legend className="mb-2 text-sm text-muted">Closure dates and times (Cairo)</legend>
          <div>
            <label htmlFor="block-start" className={detailLabel}>
              Closure starts
            </label>
            <input
              id="block-start"
              className={fieldInput}
              type="datetime-local"
              step={60}
              required
              value={start}
              aria-describedby="block-start-help"
              onChange={(event) => {
                setStart(event.target.value);
                setStartChoice("");
              }}
            />
            {start && starts.length === 0 ? (
              <p id="block-start-help" className="mt-1 text-sm text-red-800">
                This Cairo time does not exist. Choose another time.
              </p>
            ) : (
              <p id="block-start-help" className="mt-1 text-xs text-muted">
                {startsAt
                  ? `${roomDate(startsAt)} · ${roomTime(startsAt)}`
                  : "Choose a start date and time."}
              </p>
            )}
            {starts.length > 1 && (
              <label className="mt-2 block text-sm">
                Start occurrence
                <select
                  className={`${fieldInput} mt-1`}
                  required
                  value={startChoice}
                  onChange={(event) => setStartChoice(event.target.value)}
                >
                  <option value="">Choose the UTC offset</option>
                  {starts.map((instant) => (
                    <option key={instant} value={instant}>
                      {roomTimeWithOffset(instant)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div>
            <label htmlFor="block-end" className={detailLabel}>
              Closure ends
            </label>
            <input
              id="block-end"
              className={fieldInput}
              type="datetime-local"
              step={60}
              required
              value={end}
              aria-describedby="block-end-help"
              onChange={(event) => {
                setEnd(event.target.value);
                setEndChoice("");
              }}
            />
            {end && ends.length === 0 ? (
              <p id="block-end-help" className="mt-1 text-sm text-red-800">
                This Cairo time does not exist. Choose another time.
              </p>
            ) : (
              <p id="block-end-help" className="mt-1 text-xs text-muted">
                {endsAt
                  ? `${roomDate(endsAt)} · ${roomTime(endsAt)}`
                  : "Choose an end date and time."}
              </p>
            )}
            {ends.length > 1 && (
              <label className="mt-2 block text-sm">
                End occurrence
                <select
                  className={`${fieldInput} mt-1`}
                  required
                  value={endChoice}
                  onChange={(event) => setEndChoice(event.target.value)}
                >
                  <option value="">Choose the UTC offset</option>
                  {ends.map((instant) => (
                    <option key={instant} value={instant}>
                      {roomTimeWithOffset(instant)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </fieldset>
        <label className={detailLabel} htmlFor="block-reason">
          Closure reason
        </label>
        <textarea
          id="block-reason"
          className={fieldInput}
          rows={3}
          maxLength={500}
          required
          value={reason}
          disabled={pending || uncertain}
          onChange={(event) => setReason(event.target.value)}
        />
        <StaffRoomError error={error} />
        {uncertain && (
          <p role="status" className="text-sm text-muted">
            The result is uncertain. Retry this unchanged request to recover its result, or close
            and review the closure list before making another change.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Close
          </DialogClose>
          <button
            type="submit"
            className={`${primaryButton} aria-disabled:opacity-60`}
            aria-disabled={pending}
          >
            {pending && <span aria-hidden="true" className={spinner} />}{" "}
            {pending ? "Creating…" : "Create closure"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
