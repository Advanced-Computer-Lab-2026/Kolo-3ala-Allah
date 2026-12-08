import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import type { StaffReservation, StaffReservationFilters } from "../../shared/api/staff-rooms";
import { QueryState } from "../../shared/ui/QueryState";
import {
  badge,
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  pageTitle,
} from "../../shared/ui/styles";
import { useCancelStaffReservation, useStaffReservations } from "./staff-queries";
import { StaffRoomsOnly, StaffRoomNavigation } from "./components/StaffRoomsOnly";
import { StaffRoomPicker } from "./components/StaffRoomPicker";
import { StaffReasonDialog } from "./components/StaffReasonDialog";
import { RoomPagination } from "./components/RoomPagination";
import { roomDate, roomTime, useRoomNow, reservationStatus, canCancelReservation } from "./time";

export function StaffReservationsPage() {
  return (
    <StaffRoomsOnly>
      <ReservationsContent />
    </StaffRoomsOnly>
  );
}
function ReservationsContent() {
  const [params, setParams] = useSearchParams(),
    target = params.get("reservation"),
    validTarget = target && /^[a-f\d]{24}$/i.test(target) ? target : null;
  const [roomId, setRoomId] = useState(""),
    [status, setStatus] = useState<NonNullable<StaffReservationFilters["status"]>>("upcoming"),
    [dateFrom, setDateFrom] = useState(""),
    [dateTo, setDateTo] = useState(""),
    [offset, setOffset] = useState(0),
    [filters, setFilters] = useState<StaffReservationFilters>({ status: "upcoming" }),
    [selected, setSelected] = useState<StaffReservation | null>(null),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const query = useStaffReservations(
      validTarget
        ? { reservationId: validTarget, status: "all", limit: 10, offset: 0 }
        : { ...filters, limit: 10, offset },
    ),
    cancel = useCancelStaffReservation(),
    now = useRoomNow(),
    heading = useRef<HTMLHeadingElement>(null);
  function search(event: FormEvent) {
    event.preventDefault();
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError("Start date must not follow end date.");
      return;
    }
    setError("");
    setOffset(0);
    setParams({});
    setFilters({
      status,
      ...(roomId ? { roomId } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
    });
  }
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className={`${pageTitle} mb-6`} ref={heading} tabIndex={-1}>
        Room reservations
      </h1>
      <StaffRoomNavigation />
      {target && !validTarget && (
        <p role="alert" className="mb-4 text-sm text-red-800">
          This reservation link is invalid. Use the filters below.
        </p>
      )}
      {validTarget && (
        <div className="mb-5 rounded-lg border border-line bg-wash p-4 text-sm">
          <p>
            Reviewing the reservation linked from a blocked change. After explicit cancellation,
            return to the previous tab and retry that change.
          </p>
          <button
            className={`${glassButton} mt-3`}
            type="button"
            onClick={() => {
              setParams({});
              setOffset(0);
            }}
          >
            Show all reservations
          </button>
        </div>
      )}
      {!validTarget && (
        <form
          aria-label="Filter staff reservations"
          onSubmit={search}
          className="mb-6 space-y-4 border-b border-line pb-5"
        >
          <div className={filterGrid}>
            <StaffRoomPicker value={roomId} onChange={setRoomId} />
            <div>
              <label htmlFor="staff-reservation-status" className={detailLabel}>
                Reservation status
              </label>
              <select
                id="staff-reservation-status"
                className={fieldInput}
                value={status}
                onChange={(event) => setStatus(event.target.value as typeof status)}
              >
                {[
                  ["upcoming", "Upcoming"],
                  ["ongoing", "Ongoing"],
                  ["completed", "Completed"],
                  ["cancelled", "Cancelled"],
                  ["all", "All"],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reservation-from" className={detailLabel}>
                From date (Cairo)
              </label>
              <input
                id="reservation-from"
                className={fieldInput}
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="reservation-to" className={detailLabel}>
                Through date (Cairo)
              </label>
              <input
                id="reservation-to"
                className={fieldInput}
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button className={glassButton} type="submit" disabled={query.isFetching}>
              Apply reservation filters
            </button>
            <button
              className={glassButton}
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              Refresh reservations
            </button>
          </div>
        </form>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-lg border border-line bg-wash p-4 text-sm">
          {notice}
        </p>
      )}
      <QueryState pending={query.isPending} error={query.isError} retry={() => query.refetch()} />
      {query.data && !query.isError && (
        <section aria-label="Staff reservation records" aria-busy={query.isFetching}>
          <p className="text-sm text-muted">
            {query.data.total} {query.data.total === 1 ? "reservation" : "reservations"} · Cairo
            times
          </p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {query.data.items.map((record) => {
              const label = reservationStatus(record, now);
              return (
                <li
                  key={record.id}
                  className="grid min-w-0 gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-lg font-semibold">
                        {record.roomCode ?? "Room details unavailable"}
                      </h2>
                      <span
                        className={
                          label === "Confirmed" || label === "In progress"
                            ? badge.accent
                            : badge.neutral
                        }
                      >
                        {label}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-sm text-muted">
                      {record.building ?? "Building not recorded"}
                      {record.attendance !== null ? ` · ${record.attendance} people` : ""}
                    </p>
                    <p className="mt-2 text-sm">
                      {roomDate(record.startsAt)} · {roomTime(record.startsAt)} –{" "}
                      {roomTime(record.endsAt)}
                    </p>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <dt className="text-muted">Organizer</dt>
                        <dd className="break-words">
                          {record.organizer?.fullName ?? "Name not recorded"}
                          {record.organizer?.email && <> · {record.organizer.email}</>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Purpose</dt>
                        <dd className="break-words">{record.purpose ?? "Purpose not recorded"}</dd>
                      </div>
                      {record.status === "cancelled" && (
                        <div>
                          <dt className="text-muted">Cancellation</dt>
                          <dd className="break-words">
                            {record.cancellationReason ?? "Reason not recorded"} ·{" "}
                            {record.cancelledByName ??
                              record.cancelledByEmail ??
                              "Actor not recorded"}
                            {record.cancelledAt && (
                              <>
                                {" "}
                                · {roomDate(record.cancelledAt)} {roomTime(record.cancelledAt)}
                              </>
                            )}
                          </dd>
                        </div>
                      )}
                    </dl>
                    {label === "In progress" && (
                      <p className="mt-3 text-sm text-muted">
                        This booking has started. Choose a compatible change or wait for it to end.
                      </p>
                    )}
                  </div>
                  {canCancelReservation(record, now) && (
                    <button
                      type="button"
                      className={`${glassButton} self-start`}
                      disabled={query.isFetching}
                      onClick={() => setSelected(record)}
                      aria-label={`Cancel reservation for ${record.roomCode ?? "this room"} on ${roomDate(record.startsAt)} at ${roomTime(record.startsAt)}`}
                    >
                      Cancel reservation
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {!query.data.items.length && (
            <p className="py-7 text-sm text-muted">
              {validTarget
                ? "This reservation was not found. Refresh or use the reservation filters."
                : "No reservations match these filters."}
            </p>
          )}
          {!validTarget && (
            <RoomPagination
              offset={offset}
              count={query.data.items.length}
              total={query.data.total}
              limit={10}
              pending={query.isFetching}
              onPage={setOffset}
            />
          )}
        </section>
      )}
      {selected && (
        <StaffReasonDialog
          title={`Cancel reservation for ${selected.roomCode ?? "this room"}?`}
          description={
            <>
              {selected.organizer?.fullName ?? "Student"} · {roomDate(selected.startsAt)}{" "}
              {roomTime(selected.startsAt)} – {roomTime(selected.endsAt)} · Cairo. The student will
              receive the reason. History is retained.
            </>
          }
          actionLabel="Cancel reservation"
          action={(reason) => cancel.mutateAsync({ id: selected.id, reason })}
          onClose={() => setSelected(null)}
          onDone={() => {
            setSelected(null);
            setOffset(0);
            setNotice(
              `Reservation for ${selected.roomCode ?? "the room"} cancelled. ${validTarget ? "Return to the previous tab and retry the blocked change." : "History is retained."}`,
            );
            requestAnimationFrame(() => heading.current?.focus());
          }}
        />
      )}
    </div>
  );
}
