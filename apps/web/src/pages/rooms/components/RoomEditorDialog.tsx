import { useId, useRef, useState, type FormEvent } from "react";
import type { CreateRoom, RoomCandidate, StaffRoom } from "../../../shared/api/staff-rooms";
import { getStaffRoom } from "../../../shared/api/staff-rooms";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import { useCreateStaffRoom, useEditStaffRoom } from "../staff-queries";
import { roomLines } from "../staff-time";
import { StaffRoomError } from "./StaffRoomError";
import { RoomFacilityPicker } from "./RoomFacilityPicker";

export function RoomEditorDialog({
  room,
  candidate,
  onClose,
  onDone,
}: {
  room: StaffRoom | null;
  candidate?: RoomCandidate | undefined;
  onClose: () => void;
  onDone: (room: StaffRoom) => void;
}) {
  const formId = useId();
  const initial = room ?? {
    code: candidate?.label ?? "",
    building: "",
    capacity: "",
    facilities: [],
    aliases: candidate?.aliases ?? [],
    openingHours: [],
    active: true,
    revision: 0,
  };
  const [revision, setRevision] = useState(initial.revision),
    [code, setCode] = useState(initial.code),
    [building, setBuilding] = useState(initial.building),
    [capacity, setCapacity] = useState(String(initial.capacity)),
    [facilities, setFacilities] = useState<string[]>(initial.facilities),
    [aliases, setAliases] = useState(
      [...new Set([...initial.aliases, ...(candidate?.aliases ?? [])])].join("\n"),
    ),
    [active, setActive] = useState(initial.active);
  const [hours] = useState(
    Array.from({ length: 7 }, (_, day) => ({ day, startTime: "08:00", endTime: "18:00" })),
  );
  const [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const create = useCreateStaffRoom(),
    edit = useEditStaffRoom(),
    busy = useRef(false);
  async function reload() {
    if (!room || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const current = await getStaffRoom(room.id);
      setRevision(current.revision);
      setCode(current.code);
      setBuilding(current.building);
      setCapacity(String(current.capacity));
      setFacilities(current.facilities);
      setAliases(current.aliases.join("\n"));
      setActive(current.active);
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (
      !code.trim() ||
      !building.trim() ||
      !Number.isInteger(Number(capacity)) ||
      Number(capacity) < 1
    ) {
      setError("Enter a room code, building and verified whole-number capacity.");
      return;
    }
    if (hours.some((hour) => !hour.startTime || !hour.endTime || hour.startTime >= hour.endTime)) {
      setError("Every opening interval must end after it starts on the same day.");
      return;
    }
    if (
      hours.some((hour, index) =>
        hours
          .slice(0, index)
          .some(
            (other) =>
              other.day === hour.day &&
              other.startTime < hour.endTime &&
              hour.startTime < other.endTime,
          ),
      )
    ) {
      setError("Opening intervals for the same day must not overlap.");
      return;
    }
    const body: CreateRoom = {
      code: code.trim(),
      building: building.trim(),
      capacity: Number(capacity),
      facilities,
      aliases: roomLines(aliases),
      active,
      openingHours: hours.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
    };
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      onDone(
        room
          ? await edit.mutateAsync({ id: room.id, body: { ...body, revision } })
          : await create.mutateAsync(body),
      );
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy={`${formId}-title`}
      onClose={onClose}
      dismissible={!pending}
      className="max-w-3xl"
    >
      <h2 id={`${formId}-title`} className="text-xl font-semibold">
        {room ? `Edit ${room.code}` : "Add a room"}
      </h2>
      <p className="mt-2 text-sm text-muted">
        Use verified university details. Continue to calculated availability to enable booking.
        Existing reservations are protected.
      </p>
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-5">
        <fieldset disabled={pending} className={`${filterGrid} min-w-0`}>
          <div>
            <label htmlFor={`${formId}-code`} className={detailLabel}>
              Room code
            </label>
            <input
              id={`${formId}-code`}
              className={fieldInput}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              maxLength={200}
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-building`} className={detailLabel}>
              Building
            </label>
            <input
              id={`${formId}-building`}
              className={fieldInput}
              value={building}
              onChange={(event) => setBuilding(event.target.value)}
              maxLength={200}
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-capacity`} className={detailLabel}>
              Verified capacity
            </label>
            <input
              id={`${formId}-capacity`}
              type="number"
              min={1}
              max={10000}
              step={1}
              className={fieldInput}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              required
            />
          </div>
          <div>
            <RoomFacilityPicker
              label="Facilities"
              value={facilities}
              onChange={setFacilities}
              disabled={pending}
            />
          </div>
          <div>
            <label htmlFor={`${formId}-aliases`} className={detailLabel}>
              Teaching-room labels (one per line)
            </label>
            <textarea
              id={`${formId}-aliases`}
              rows={3}
              className={fieldInput}
              value={aliases}
              onChange={(event) => setAliases(event.target.value)}
              aria-describedby={`${formId}-aliases-help`}
            />
            <p id={`${formId}-aliases-help`} className="mt-1 text-xs text-muted">
              The room code is matched automatically. Add other names used in teaching schedules; a
              label may belong to only one room.
            </p>
          </div>
        </fieldset>
        <p className="border-t border-line pt-4 text-sm text-muted">
          Daily booking window: 08:00–18:00 Cairo. Published lessons determine free periods.
        </p>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={active}
            disabled={pending}
            onChange={(event) => setActive(event.target.checked)}
            className="size-5 shrink-0 accent-accent"
          />
          Active room
        </label>
        {!active && (
          <p className="text-sm text-amber-900">
            Saving archives this room and stops new bookings. Historical references are retained.
            Upcoming reservations must be explicitly cancelled first.
          </p>
        )}
        <StaffRoomError error={error} />
        {Boolean(error) && room && (
          <div className="text-sm">
            <p className="text-muted">
              If another staff member changed this room, reload its details. This replaces your
              unsaved entries.
            </p>
            <button
              type="button"
              className={`${glassButton} mt-2`}
              disabled={pending}
              onClick={() => void reload()}
            >
              Reload current room
            </button>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Close
          </DialogClose>
          <button
            className={`${primaryButton} aria-disabled:cursor-wait aria-disabled:opacity-60`}
            type="submit"
            aria-disabled={pending}
          >
            {pending && <span aria-hidden="true" className={spinner} />}{" "}
            {pending ? "Saving…" : room ? "Save room" : "Continue to availability"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
