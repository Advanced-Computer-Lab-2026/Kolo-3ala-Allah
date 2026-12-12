import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  advisorEventQuery,
  advisorEventsQuery,
  importAttendees,
  removeAttendee,
  updateAttendee,
  type AdvisorEvent,
  type AttendeeInput,
  type EventAttendee,
} from "../../shared/api/events";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import { EmptyState } from "../../shared/ui/EmptyState";
import { Icon } from "../../shared/ui/Icon";
import { notify } from "../../shared/ui/messages";
import {
  contentPanel,
  fieldInput,
  glassButton,
  iconButton,
  inputIcon,
  primaryButton,
  spinner,
  subsectionHeading,
  table,
  tableBody,
  tableCell,
  tableHead,
  tableRow,
  textLink,
} from "../../shared/ui/styles";
import {
  downloadAttendanceCsv,
  downloadAttendanceTemplate,
  readAttendanceCsv,
  type AttendanceImport,
} from "./attendance-csv";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const checkbox = "size-5 shrink-0 cursor-pointer rounded accent-accent";

function useEventCache(userId: string, eventId: string) {
  const cache = useQueryClient();
  const key = advisorEventQuery(userId, eventId).queryKey;
  return {
    key,
    cache,
    store(event: AdvisorEvent) {
      cache.setQueryData(key, event);
      void cache.invalidateQueries({ queryKey: advisorEventsQuery(userId).queryKey });
    },
  };
}

export function AttendanceSection({ userId, event }: { userId: string; event: AdvisorEvent }) {
  const { store, cache, key } = useEventCache(userId, event.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<(AttendanceImport & { file: string }) | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const searchId = useId();
  const attendees = event.attendees;
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return attendees;
    return attendees.filter((attendee) =>
      [attendee.name, attendee.email ?? "", attendee.studentId ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [attendees, search]);

  const toggle = useMutation({
    mutationFn: ({ id, present }: { id: string; present: boolean }) =>
      updateAttendee(event.id, id, { present }),
    onMutate: async ({ id, present }) => {
      await cache.cancelQueries({ queryKey: key });
      const previous = cache.getQueryData<AdvisorEvent>(key);
      if (previous)
        cache.setQueryData<AdvisorEvent>(key, {
          ...previous,
          presentCount: previous.presentCount + (present ? 1 : -1),
          attendees: previous.attendees.map((item) =>
            item.id === id ? { ...item, present } : item,
          ),
        });
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) cache.setQueryData(key, context.previous);
      notify.error(error.message);
    },
    onSuccess: store,
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeAttendee(event.id, id),
    onMutate: (id) => setBusyId(id),
    onSettled: () => setBusyId(null),
    onError: (error) => notify.error(error.message),
    onSuccess: store,
  });

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) {
      notify.error("Choose a CSV file smaller than 2 MB.");
      return;
    }
    const parsed = readAttendanceCsv(await file.text());
    if (parsed.attendees.length === 0)
      notify.error(
        "No attendees found. The file needs a Name column, or names in the first column.",
      );
    else setPendingImport({ ...parsed, file: file.name });
  }

  const rowActions = (attendee: EventAttendee) => (
    <button
      type="button"
      className={iconButton}
      aria-label={`Remove ${attendee.name}`}
      title="Remove"
      disabled={busyId === attendee.id}
      onClick={() => remove.mutate(attendee.id)}
    >
      {busyId === attendee.id ? (
        <span className={spinner} />
      ) : (
        <Icon name="close" className="size-4" />
      )}
    </button>
  );

  return (
    <section
      aria-labelledby="event-attendance-title"
      className={`${contentPanel} mt-4 min-w-0 overflow-hidden`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3">
        <h2 id="event-attendance-title" className={subsectionHeading}>
          Attendance list
          <span className="ml-2 text-sm font-medium text-muted tabular-nums">
            {event.attendeeCount}
          </span>
        </h2>
        {attendees.length > 0 && (
          <div className="group relative order-last flex min-w-0 basis-full items-center sm:order-none sm:ml-auto sm:max-w-64 sm:flex-1 sm:basis-auto">
            <label htmlFor={searchId} className="sr-only">
              Search attendees
            </label>
            <Icon name="search" className={`${inputIcon} size-4`} />
            <input
              id={searchId}
              type="search"
              className={`${fieldInput} pl-9`}
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void chooseFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button type="button" className={glassButton} onClick={() => fileInput.current?.click()}>
            <Icon name="upload" className="size-4 shrink-0" />
            <span className="sr-only sm:not-sr-only">Import</span>
          </button>
          {attendees.length > 0 && (
            <button
              type="button"
              className={glassButton}
              onClick={() => downloadAttendanceCsv(event.title, attendees)}
            >
              <Icon name="download" className="size-4 shrink-0" />
              <span className="sr-only sm:not-sr-only">Export</span>
            </button>
          )}
        </div>
      </div>

      <AddAttendeeForm userId={userId} eventId={event.id} />

      {attendees.length === 0 ? (
        <EmptyState
          compact
          icon="users"
          title="No one on the list yet"
          action={
            <button type="button" className={textLink} onClick={downloadAttendanceTemplate}>
              <Icon name="download" />
              Download a CSV template
            </button>
          }
        >
          Add people above, or import a CSV with Name, Email and Student ID columns.
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState compact icon="search" title={`No one matches “${search.trim()}”`}>
          Search by name, email or student ID.
        </EmptyState>
      ) : (
        <>
          <table className={`${table} hidden md:table`}>
            <thead className={tableHead}>
              <tr>
                <th scope="col" className="w-24">
                  Present
                </th>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col" className="w-36">
                  Student ID
                </th>
                <th scope="col" className="w-16">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className={tableBody}>
              {visible.map((attendee) => (
                <tr key={attendee.id} className={tableRow}>
                  <td className={`${tableCell} py-2`}>
                    <input
                      type="checkbox"
                      className={checkbox}
                      aria-label={`${attendee.name} present`}
                      checked={attendee.present}
                      onChange={(e) =>
                        toggle.mutate({ id: attendee.id, present: e.target.checked })
                      }
                    />
                  </td>
                  <td className={`${tableCell} py-2 font-semibold wrap-anywhere text-ink`}>
                    {attendee.name}
                  </td>
                  <td className={`${tableCell} py-2 wrap-anywhere text-muted`}>
                    {attendee.email ?? "—"}
                  </td>
                  <td className={`${tableCell} py-2 text-muted tabular-nums`}>
                    {attendee.studentId ?? "—"}
                  </td>
                  <td className={`${tableCell} py-1 text-right`}>{rowActions(attendee)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line md:hidden" aria-label="Attendees">
            {visible.map((attendee) => (
              <li key={attendee.id} className="flex min-w-0 items-center gap-1 pr-2">
                <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2">
                  <input
                    type="checkbox"
                    className={checkbox}
                    checked={attendee.present}
                    onChange={(e) => toggle.mutate({ id: attendee.id, present: e.target.checked })}
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold wrap-anywhere text-ink">
                      {attendee.name}
                    </span>
                    {(attendee.email || attendee.studentId) && (
                      <span className="block text-sm wrap-anywhere text-muted">
                        {[attendee.email, attendee.studentId].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                </label>
                {rowActions(attendee)}
              </li>
            ))}
          </ul>
        </>
      )}

      {pendingImport && (
        <ImportDialog
          userId={userId}
          event={event}
          data={pendingImport}
          onClose={() => setPendingImport(null)}
        />
      )}
    </section>
  );
}

function AddAttendeeForm({ userId, eventId }: { userId: string; eventId: string }) {
  const { store } = useEventCache(userId, eventId);
  const [draft, setDraft] = useState({ name: "", email: "", studentId: "" });
  const [error, setError] = useState("");
  const nameField = useRef<HTMLInputElement>(null);
  const add = useMutation({
    mutationFn: (attendee: AttendeeInput) => importAttendees(eventId, [attendee]),
    onSuccess: (result) => {
      store(result.event);
      if (result.skipped) setError("This person is already on the list.");
      else {
        setDraft({ name: "", email: "", studentId: "" });
        nameField.current?.focus();
      }
    },
    onError: (failure) => setError(failure.message),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const name = draft.name.trim(),
      email = draft.email.trim();
    if (!name) {
      setError("Enter the attendee's name.");
      nameField.current?.focus();
      return;
    }
    if (email && !emailPattern.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    add.mutate({ name, email: email || null, studentId: draft.studentId.trim() || null });
  }
  const field = (key: keyof typeof draft, label: string, extra: object = {}) => (
    <input
      aria-label={key === "name" ? label : `${label} (optional)`}
      placeholder={key === "name" ? label : `${label} (optional)`}
      className={fieldInput}
      value={draft[key]}
      readOnly={add.isPending}
      aria-describedby={error ? "attendee-add-error" : undefined}
      onChange={(e) => {
        setDraft({ ...draft, [key]: e.target.value });
        setError("");
      }}
      {...extra}
    />
  );
  return (
    <form
      className="border-b border-line bg-surface/60 px-4 py-3"
      onSubmit={submit}
      noValidate
      aria-label="Add a person"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto]">
        {field("name", "Full name", {
          className: `${fieldInput} col-span-2 sm:col-span-1`,
          ref: nameField,
          maxLength: 120,
          autoComplete: "off",
        })}
        {field("email", "Email", {
          type: "email",
          maxLength: 200,
          inputMode: "email",
          autoComplete: "off",
        })}
        {field("studentId", "Student ID", { maxLength: 40, autoComplete: "off" })}
        <button
          type="submit"
          className={`${primaryButton} col-span-2 sm:col-span-1`}
          disabled={add.isPending}
        >
          {add.isPending ? <span className={spinner} /> : <Icon name="plus" className="size-4" />}
          Add
        </button>
      </div>
      {error && (
        <p id="attendee-add-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

function ImportDialog({
  userId,
  event,
  data,
  onClose,
}: {
  userId: string;
  event: AdvisorEvent;
  data: AttendanceImport & { file: string };
  onClose: () => void;
}) {
  const { store } = useEventCache(userId, event.id);
  const [mode, setMode] = useState<"append" | "replace">("append");
  const mutation = useMutation({
    mutationFn: () => importAttendees(event.id, data.attendees, mode),
    retry: false,
    onSuccess: (result) => {
      store(result.event);
      notify.success(
        `Imported ${result.added} ${result.added === 1 ? "person" : "people"}${result.skipped ? `; ${result.skipped} already on the list` : ""}.`,
      );
      onClose();
    },
  });
  const preview = data.attendees.slice(0, 6);
  const count = data.attendees.length;
  const radio =
    "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm transition-colors duration-150 hover:bg-wash has-checked:border-accent has-checked:bg-wash motion-reduce:transition-none";
  return (
    <Dialog
      labelledBy="attendance-import-title"
      onClose={onClose}
      dismissible={!mutation.isPending}
      className="max-w-xl"
    >
      <h2 id="attendance-import-title" className="text-xl font-semibold">
        Import {count} {count === 1 ? "person" : "people"}
      </h2>
      <p className="mt-1 text-sm wrap-anywhere text-muted">
        From {data.file}
        {data.invalidRows.length > 0 &&
          `. ${data.invalidRows.length} ${data.invalidRows.length === 1 ? "row was" : "rows were"} skipped because the name or email could not be read (row ${data.invalidRows.slice(0, 6).join(", ")}${data.invalidRows.length > 6 ? "…" : ""})`}
        .
      </p>
      <div className="mt-4 overflow-hidden rounded-lg border border-line">
        <table className={table}>
          <thead className={tableHead}>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Student ID</th>
            </tr>
          </thead>
          <tbody className={tableBody}>
            {preview.map((attendee, index) => (
              <tr key={index}>
                <td className={`${tableCell} py-2 font-semibold wrap-anywhere`}>{attendee.name}</td>
                <td className={`${tableCell} py-2 wrap-anywhere text-muted`}>
                  {attendee.email ?? "—"}
                </td>
                <td className={`${tableCell} py-2 text-muted`}>{attendee.studentId ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {count > preview.length && (
          <p className="border-t border-line px-4 py-2 text-sm text-muted">
            and {count - preview.length} more
          </p>
        )}
      </div>
      {event.attendeeCount > 0 && (
        <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">
            The list already has {event.attendeeCount}{" "}
            {event.attendeeCount === 1 ? "person" : "people"}
          </legend>
          <label className={radio}>
            <input
              type="radio"
              name="import-mode"
              className="size-4 accent-accent"
              checked={mode === "append"}
              onChange={() => setMode("append")}
            />
            Add to the list
          </label>
          <label className={radio}>
            <input
              type="radio"
              name="import-mode"
              className="size-4 accent-accent"
              checked={mode === "replace"}
              onChange={() => setMode("replace")}
            />
            Replace the list
          </label>
        </fieldset>
      )}
      <p className="mt-3 text-sm text-muted">
        People already listed with the same email or student ID are skipped.
      </p>
      {mutation.error && (
        <p role="alert" className="mt-3 text-sm text-danger wrap-anywhere">
          {mutation.error.message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <DialogClose className={glassButton} disabled={mutation.isPending}>
          Cancel
        </DialogClose>
        <button
          type="button"
          className={primaryButton}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? "Importing…" : "Import"}
        </button>
      </div>
    </Dialog>
  );
}
