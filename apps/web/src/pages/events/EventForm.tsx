import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  advisorEventQuery,
  advisorEventsQuery,
  saveAdvisorEvent,
  type AdvisorEvent,
} from "../../shared/api/events";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import { notify } from "../../shared/ui/messages";
import { detailLabel, fieldInput, glassButton, primaryButton } from "../../shared/ui/styles";

export function EventForm({
  userId,
  event,
  onClose,
  onDone,
}: {
  userId: string;
  event?: AdvisorEvent;
  onClose: () => void;
  onDone: (event: AdvisorEvent) => void;
}) {
  const cache = useQueryClient();
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [titleError, setTitleError] = useState("");
  const titleField = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const mutation = useMutation({
    mutationFn: () =>
      saveAdvisorEvent({ title: title.trim(), description: description.trim() }, event?.id),
    retry: false,
  });
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    if (!title.trim()) {
      setTitleError("Enter an event title.");
      titleField.current?.focus();
      return;
    }
    busy.current = true;
    try {
      const saved = await mutation.mutateAsync();
      const detailKey = advisorEventQuery(userId, saved.id).queryKey;
      await cache.cancelQueries({ queryKey: detailKey });
      cache.setQueryData(detailKey, saved);
      void cache.invalidateQueries({ queryKey: advisorEventsQuery(userId).queryKey });
      notify.success(event ? "Event updated." : "Event created.");
      onDone(saved);
    } catch {
      // Keep the draft open. The mutation error is displayed with the form.
    } finally {
      busy.current = false;
    }
  }
  return (
    <Dialog
      labelledBy="event-form-title"
      onClose={onClose}
      dismissible={!mutation.isPending}
      className="max-w-lg"
    >
      <h2 id="event-form-title" className="text-xl font-semibold">
        {event ? "Edit event" : "Create event"}
      </h2>
      <form className="mt-5 space-y-4" onSubmit={(e) => void submit(e)}>
        <div>
          <label className={detailLabel} htmlFor="event-title">
            Title
          </label>
          <input
            id="event-title"
            ref={titleField}
            className={`${fieldInput} text-base`}
            value={title}
            required
            maxLength={100}
            readOnly={mutation.isPending}
            aria-invalid={!!titleError}
            aria-describedby={titleError ? "event-title-error" : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleError("");
            }}
          />
          {titleError && (
            <p id="event-title-error" role="alert" className="mt-2 text-sm text-danger">
              {titleError}
            </p>
          )}
        </div>
        <div>
          <label className={detailLabel} htmlFor="event-description">
            Description (optional)
          </label>
          <textarea
            id="event-description"
            className={`${fieldInput} text-base`}
            rows={4}
            value={description}
            maxLength={500}
            readOnly={mutation.isPending}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {mutation.error && (
          <p role="alert" className="text-sm text-danger [overflow-wrap:anywhere]">
            {mutation.error.message}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={mutation.isPending}>
            Close
          </DialogClose>
          <button type="submit" className={primaryButton} disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : event ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
