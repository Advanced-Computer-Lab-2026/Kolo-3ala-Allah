import { useState, type FormEvent } from "react";
import type { CalendarSession } from "../../../shared/api/schedules";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { fieldInput, glassButton, primaryButton, spinner } from "../../../shared/ui/styles";

export function SlotChangeRequestDialog({
  courseTitle,
  slot,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  courseTitle: string;
  slot: CalendarSession;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (preferenceNote: string) => void;
}) {
  const [preferenceNote, setPreferenceNote] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(preferenceNote.trim());
  }

  return (
    <Dialog
      labelledBy="slot-change-request-title"
      onClose={onClose}
      className="max-w-lg"
      dismissible={!pending}
    >
      <h2 id="slot-change-request-title" className="font-editorial text-2xl leading-tight">
        Request a slot change
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This sends a request for review. Your current schedule will not change.
      </p>

      <dl className="mt-5 grid gap-x-4 gap-y-3 border-y border-line py-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-muted">Course</dt>
          <dd className="mt-1 text-sm font-semibold text-ink">
            {slot.courseCode} · {courseTitle}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">Component</dt>
          <dd className="mt-1 text-sm font-semibold capitalize text-ink">{slot.component}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">Current group</dt>
          <dd className="mt-1 text-sm font-semibold text-ink">{slot.groupNumber}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">Current time</dt>
          <dd className="mt-1 text-sm font-semibold text-ink">
            {slot.startTime}–{slot.endTime} · {slot.room}
          </dd>
        </div>
      </dl>

      <form className="mt-5" onSubmit={handleSubmit}>
        <label htmlFor="slot-change-preference" className="mb-2 block text-sm font-semibold">
          Preference note <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="slot-change-preference"
          className={`${fieldInput} min-h-28 resize-y`}
          value={preferenceNote}
          maxLength={500}
          placeholder="For example, mention a preferred group or day."
          onChange={(event) => setPreferenceNote(event.target.value)}
          disabled={pending}
        />
        <p className="mt-1 text-xs text-muted">Up to 500 characters.</p>
        {error && (
          <p className="mt-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={pending}>
            Cancel
          </DialogClose>
          <button className={primaryButton} type="submit" disabled={pending}>
            {pending && <span aria-hidden="true" className={spinner} />}
            {pending ? "Submitting…" : "Submit request"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
