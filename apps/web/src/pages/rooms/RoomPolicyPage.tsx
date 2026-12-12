import { useRef, useState, type FormEvent } from "react";
import type { StaffRoomPolicy } from "../../shared/api/staff-rooms";
import { QueryState } from "../../shared/ui/QueryState";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  pageIntro,
  pageTitle,
  primaryButton,
  spinner,
} from "../../shared/ui/styles";
import { useStaffRoomPolicy, useEditStaffRoomPolicy } from "./staff-queries";
import { StaffRoomsOnly } from "./components/StaffRoomsOnly";
import { RoomNavigation } from "./components/RoomNavigation";
import { StaffRoomError } from "./components/StaffRoomError";

export function RoomPolicyPage() {
  return (
    <StaffRoomsOnly>
      <PolicyContent />
    </StaffRoomsOnly>
  );
}
function PolicyContent() {
  const query = useStaffRoomPolicy();
  return (
    <div className="mx-auto max-w-6xl">
      <header className={pageIntro}>
        <h1 className={pageTitle}>Room booking limits</h1>
      </header>
      <RoomNavigation staff />
      <QueryState pending={query.isPending} error={query.isError} retry={() => query.refetch()} />
      {query.data && (
        <PolicyForm
          policy={query.data}
          reload={async () => {
            const result = await query.refetch();
            if (result.isError) throw result.error;
            return result.data!;
          }}
        />
      )}
    </div>
  );
}
function PolicyForm({
  policy,
  reload,
}: {
  policy: StaffRoomPolicy;
  reload: () => Promise<StaffRoomPolicy>;
}) {
  const [values, setValues] = useState({
      incrementMinutes: String(policy.incrementMinutes),
      maxDurationMinutes: String(policy.maxDurationMinutes),
      advanceDays: String(policy.advanceDays),
      maxUpcomingBookings: String(policy.maxUpcomingBookings),
    }),
    [revision, setRevision] = useState(policy.revision),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null),
    [notice, setNotice] = useState("");
  const busy = useRef(false),
    mutation = useEditStaffRoomPolicy();
  async function replace() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const latest = await reload();
      setValues({
        incrementMinutes: String(latest.incrementMinutes),
        maxDurationMinutes: String(latest.maxDurationMinutes),
        advanceDays: String(latest.advanceDays),
        maxUpcomingBookings: String(latest.maxUpcomingBookings),
      });
      setRevision(latest.revision);
      setNotice("Loaded the latest limits. Unsaved entries were replaced.");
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
    setError(null);
    setNotice("");
    const body = {
      incrementMinutes: Number(values.incrementMinutes),
      maxDurationMinutes: Number(values.maxDurationMinutes),
      advanceDays: Number(values.advanceDays),
      maxUpcomingBookings: Number(values.maxUpcomingBookings),
      revision,
    };
    if (
      body.maxDurationMinutes < body.incrementMinutes ||
      body.maxDurationMinutes % body.incrementMinutes !== 0
    ) {
      setError("Maximum duration must be a positive multiple of the booking increment.");
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      const saved = await mutation.mutateAsync(body);
      setRevision(saved.revision);
      setNotice("Booking limits saved. They apply to new bookings; existing reservations remain.");
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <p className="max-w-3xl text-sm text-muted">
        These limits apply to new student reservations. Opening hours, timetable conflicts and
        existing bookings are checked separately. Existing reservations are retained when limits
        change.
      </p>
      <fieldset disabled={pending} className={filterGrid}>
        {(
          [
            ["incrementMinutes", "Booking increment (minutes)", 5, 120],
            ["maxDurationMinutes", "Maximum duration (minutes)", 5, 720],
            ["advanceDays", "Booking horizon (days)", 1, 365],
            ["maxUpcomingBookings", "Upcoming bookings per student", 1, 100],
          ] as const
        ).map(([key, label, min, max]) => (
          <div key={key}>
            <label htmlFor={`policy-${key}`} className={detailLabel}>
              {label}
            </label>
            <input
              id={`policy-${key}`}
              className={fieldInput}
              type="number"
              min={min}
              max={max}
              step={1}
              required
              value={values[key]}
              onChange={(event) =>
                setValues((current) => ({ ...current, [key]: event.target.value }))
              }
            />
          </div>
        ))}
      </fieldset>
      <StaffRoomError error={error} />
      {notice && (
        <p role="status" className="rounded-lg border border-line bg-wash p-4 text-sm">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          className={`${primaryButton} aria-disabled:opacity-60`}
          aria-disabled={pending}
        >
          {pending && <span className={spinner} aria-hidden="true" />}
          {pending ? "Saving…" : "Save booking limits"}
        </button>
        <button
          type="button"
          className={glassButton}
          disabled={pending}
          onClick={() => void replace()}
        >
          Reload current limits
        </button>
      </div>
      <p className="text-xs text-muted">
        Reload current limits replaces your unsaved entries with the latest saved values.
      </p>
    </form>
  );
}
