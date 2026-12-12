import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import { notify } from "../../shared/ui/messages";
import { badge, glassButton, pageTitle } from "../../shared/ui/styles";
import { roomErrorMessage, type RoomReservation } from "../../shared/api/rooms";
import { useMyRoomMonth } from "./queries";
import { RoomMonthCalendar } from "./components/RoomMonthCalendar";
import { calendarDateLabel, monthCells, reservationsOnDate } from "./month";
import {
  cairoDate,
  canCancelReservation,
  reservationStatus,
  roomDate,
  roomTime,
  useRoomNow,
  validDate,
} from "./time";
import { StudentRoomsOnly } from "./components/StudentRoomsOnly";
import { RoomNavigation } from "./components/RoomNavigation";
import { CancelRoomDialog } from "./components/CancelRoomDialog";
import { RoomPagination } from "./components/RoomPagination";

export function MyReservationsPage() {
  return (
    <StudentRoomsOnly>
      <MyReservationsContent />
    </StudentRoomsOnly>
  );
}
function MyReservationsContent() {
  const [params, setParams] = useSearchParams();
  const linkedDate = params.get("date");
  const target = params.get("reservation");
  const now = useRoomNow(),
    today = cairoDate(now);
  const [selectedDate, setDate] = useState(today);
  const date = linkedDate && validDate(linkedDate) ? linkedDate : selectedDate;
  const [view, setView] = useState<"upcoming" | "history" | "all">(target ? "all" : "upcoming"),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState<RoomReservation | null>(null),
    [cancelled, setCancelled] = useState<RoomReservation | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const query = useMyRoomMonth(date, view);
  const dayRecords = reservationsOnDate(query.data ?? [], date);
  const linkedRecord = target ? dayRecords.find((record) => record.id === target) : undefined;
  const orderedRecords = linkedRecord
    ? [linkedRecord, ...dayRecords.filter((record) => record.id !== target)]
    : dayRecords;
  const pageOffset = Math.min(offset, Math.max(0, Math.floor((dayRecords.length - 1) / 10) * 10));
  const items = orderedRecords.slice(pageOffset, pageOffset + 10);
  const counts =
    query.data && !query.isError
      ? Object.fromEntries(
          monthCells(date)
            .filter((day): day is string => day !== null)
            .map((day) => [day, reservationsOnDate(query.data, day).length]),
        )
      : undefined;
  function chooseDate(value: string) {
    if (linkedDate || target) setParams({});
    setDate(value);
    setOffset(0);
  }
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  function done(record: RoomReservation) {
    setSelected(null);
    setCancelled(record);
    setOffset(0);
    notify.success(`Reservation for ${record.roomCode ?? "the room"} cancelled.`);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-3">
        <h1 className={pageTitle} ref={heading} tabIndex={-1}>
          My reservations
        </h1>
      </header>
      <RoomNavigation />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter reservations" className="flex flex-wrap gap-2">
          {(
            [
              ["upcoming", "Upcoming"],
              ["history", "History"],
              ["all", "All"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`${glassButton} ${view === value ? "border-accent bg-wash text-secondary" : ""}`}
              aria-pressed={view === value}
              onClick={() => {
                setView(value);
                setOffset(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-4 text-sm text-muted">
        All times are in Cairo. Only future reservations can be cancelled.
      </p>
      {cancelled && (
        <p role="status" className="mb-4 rounded-lg border border-line bg-wash p-4 text-sm">
          Reservation for {cancelled.roomCode ?? "the room"} cancelled. It remains in History.
        </p>
      )}
      <div className="min-w-0 space-y-3">
        <details className="max-w-lg">
          <summary className={`${glassButton} cursor-pointer`}>Choose a reservation date</summary>
          <div className="mt-2">
            <RoomMonthCalendar
              value={date}
              onChange={chooseDate}
              today={today}
              counts={counts}
              busy={query.isFetching}
            />
          </div>
        </details>
        <div className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
          <h2 className="mb-3 text-lg font-semibold text-ink" aria-live="polite">
            {calendarDateLabel(date)}
          </h2>
          <QueryState
            pending={query.isPending}
            error={query.isError}
            retry={() => query.refetch()}
            pendingMessage="Loading your reservations…"
            errorMessage={roomErrorMessage(
              query.error,
              "Could not load your reservations. Please try again.",
            )}
          />
          {query.isFetching && !query.isPending && (
            <p role="status" className="mb-3 text-sm text-muted">
              Refreshing reservations…
            </p>
          )}
          {query.data && !query.isError && (
            <section aria-label="Your room reservations" aria-busy={query.isFetching}>
              <p role="status" className="text-sm text-muted">
                {dayRecords.length}{" "}
                {view === "upcoming"
                  ? "upcoming or ongoing"
                  : view === "history"
                    ? "past or cancelled"
                    : "total"}{" "}
                {dayRecords.length === 1 ? "reservation" : "reservations"}
              </p>
              {dayRecords.length === 0 && (
                <p className="py-8 text-sm text-muted">
                  {view === "upcoming"
                    ? "You have no upcoming reservations on this day."
                    : "No reservations in this view on this day."}{" "}
                </p>
              )}
              <ul className="mt-3 divide-y divide-line border-t border-line">
                {items.map((reservation) => {
                  const status = reservationStatus(reservation, now);
                  return (
                    <li
                      key={reservation.id}
                      className="grid min-w-0 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="break-words text-base font-semibold text-ink">
                            {reservation.roomCode ?? "Room details unavailable"}
                          </h2>
                          <span
                            className={
                              status === "Cancelled"
                                ? badge.neutral
                                : status === "Completed"
                                  ? badge.neutral
                                  : badge.accent
                            }
                          >
                            {status}
                          </span>
                          {reservation.id === target && (
                            <span className={badge.neutral}>Linked reservation</span>
                          )}
                        </div>
                        <p className="mt-1 break-words text-sm text-muted">
                          {reservation.building
                            ? `Building ${reservation.building}`
                            : "Building not recorded"}
                          {reservation.attendance !== null
                            ? ` · ${reservation.attendance} ${reservation.attendance === 1 ? "person" : "people"}`
                            : ""}
                        </p>
                        <p className="mt-2 text-sm">
                          <time dateTime={reservation.startsAt}>
                            {roomDate(reservation.startsAt)} · {roomTime(reservation.startsAt)}
                          </time>
                          –<time dateTime={reservation.endsAt}>{roomTime(reservation.endsAt)}</time>
                        </p>
                        <p className="mt-2 break-words text-sm">
                          {reservation.purpose ?? "Purpose not recorded"}
                        </p>
                        {reservation.cancellationReason && (
                          <p className="mt-2 break-words text-sm text-muted">
                            Cancellation reason: {reservation.cancellationReason}
                          </p>
                        )}
                        {status === "In progress" && (
                          <p className="mt-2 text-xs text-muted">
                            This reservation has started and can no longer be cancelled.
                          </p>
                        )}
                      </div>
                      {canCancelReservation(reservation, now) && (
                        <div className="self-start">
                          <button
                            type="button"
                            className={glassButton}
                            disabled={query.isFetching}
                            onClick={() => setSelected(reservation)}
                            aria-label={`Cancel reservation for ${reservation.roomCode ?? "this room"} on ${roomDate(reservation.startsAt)} at ${roomTime(reservation.startsAt)}`}
                          >
                            Cancel reservation
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <RoomPagination
                offset={pageOffset}
                count={items.length}
                total={dayRecords.length}
                limit={10}
                pending={query.isFetching}
                onPage={setOffset}
              />
            </section>
          )}
        </div>
      </div>
      {selected && (
        <CancelRoomDialog
          reservation={selected}
          onClose={() => setSelected(null)}
          onDone={done}
          onStale={() => {
            void query.refetch();
          }}
        />
      )}
    </div>
  );
}
