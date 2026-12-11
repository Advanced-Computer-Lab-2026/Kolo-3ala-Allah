import { useAccount } from "../accounts/session";
import { submitHallRequest, type HallBooking, type HallRequest } from "../../shared/api/halls";
import { eventQueryKey, type AdvisorEvent } from "../../shared/api/events";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import { notify } from "../../shared/ui/messages";
import { detailLabel, fieldInput, glassButton, pageIntro, pageTitle } from "../../shared/ui/styles";
import {
  roomErrorMessage,
  type RoomPolicy,
  type RoomReservation,
  type RoomSearch,
} from "../../shared/api/rooms";
import { useRoomAvailability, useRoomPolicy } from "./queries";
import {
  cairoDate,
  durationLabel,
  roomDate,
  roomTime,
  shiftDate,
  useRoomNow,
  validDate,
} from "./time";
import { StudentRoomsOnly } from "./components/StudentRoomsOnly";
import { BookingDialog, type RoomSelection } from "./components/BookingDialog";
import { RoomResult } from "./components/RoomResult";
import { RoomPagination } from "./components/RoomPagination";
import { RoomFacilityPicker } from "./components/RoomFacilityPicker";
import { RoomMonthCalendar } from "./components/RoomMonthCalendar";
import { calendarDateLabel } from "./month";

export function ReserveRoomPage() {
  return (
    <StudentRoomsOnly>
      <ReserveRoomContent />
    </StudentRoomsOnly>
  );
}
type HallEvent = Pick<AdvisorEvent, "id" | "title">;

export function ReserveRoomContent({ hall = false, event }: { hall?: boolean; event?: HallEvent }) {
  const policy = useRoomPolicy(true);
  const account = useAccount();
  return (
    <div className="mx-auto max-w-6xl">
      <header className={pageIntro}>
        <h1 className={pageTitle}>{hall ? "Request a hall" : "Reserve a room"}</h1>
        {!hall && account.data?.role === "advisor" && (
          <Link className={glassButton} to="/rooms/hall-requests">
            Hall requests
          </Link>
        )}
        {hall && (
          <Link className={glassButton} to="/rooms/hall-requests">
            My hall requests
          </Link>
        )}
      </header>
      {event && (
        <p className="mb-4 text-sm [overflow-wrap:anywhere]">
          Event:{" "}
          <Link
            className={`${glassButton} max-w-full whitespace-normal text-left [overflow-wrap:anywhere]`}
            to={`/events/${event.id}`}
          >
            {event.title}
          </Link>
        </p>
      )}
      <QueryState
        pending={policy.isPending}
        error={policy.isError}
        retry={() => policy.refetch()}
        pendingMessage="Loading booking rules…"
        errorMessage={roomErrorMessage(
          policy.error,
          "Could not load booking rules. Please try again.",
        )}
      />
      {policy.data && <RoomSearchForm policy={policy.data} hall={hall} eventId={event?.id} />}
    </div>
  );
}
export function RoomSearchForm({
  policy,
  hall = false,
  eventId,
}: {
  policy: RoomPolicy;
  hall?: boolean;
  eventId?: string | undefined;
}) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [hallSuccess, setHallSuccess] = useState<HallRequest | null>(null);
  const now = useRoomNow(),
    today = cairoDate(now),
    lastDate = shiftDate(today, policy.advanceDays);
  const [date, setDate] = useState(today),
    [duration, setDuration] = useState(policy.incrementMinutes),
    [attendance, setAttendance] = useState("1"),
    [facilities, setFacilities] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState<RoomSearch | null>(null),
    [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState<RoomSelection | null>(null),
    [purpose, setPurpose] = useState(""),
    [success, setSuccess] = useState<RoomReservation | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);
  const query = useRoomAvailability(
    submitted ? { ...submitted, limit: 10, offset } : null,
    true,
    hall,
  );
  const requiredFacilities = facilities;
  const dirty =
    submitted !== null &&
    (submitted.date !== date ||
      submitted.durationMinutes !== duration ||
      submitted.attendance !== Number(attendance) ||
      JSON.stringify(submitted.facilities) !== JSON.stringify(requiredFacilities));
  const durations = Array.from(
    { length: Math.floor(policy.maxDurationMinutes / policy.incrementMinutes) },
    (_, index) => (index + 1) * policy.incrementMinutes,
  );
  const validationError =
    !validDate(date) || date < today || date > lastDate
      ? `Choose a Cairo date from ${today} through ${lastDate}.`
      : !durations.includes(duration)
        ? "Booking rules changed. Choose a valid duration."
        : !Number.isInteger(Number(attendance)) ||
            Number(attendance) < 1 ||
            Number(attendance) > 10000
          ? "Enter a whole number of people between 1 and 10,000."
          : facilities.length > 30 || facilities.some((value) => value.length > 200)
            ? "Use up to 30 facilities, each no longer than 200 characters."
            : "";
  const currentSearch = useMemo<RoomSearch | null>(
    () =>
      validationError
        ? null
        : { date, durationMinutes: duration, attendance: Number(attendance), facilities },
    [validationError, date, duration, attendance, facilities],
  );
  useEffect(() => {
    setOffset(0);
    setSubmitted(currentSearch);
    setSuccess(null);
    setHallSuccess(null);
  }, [hall, currentSearch]);
  useEffect(() => {
    if (focusResults.current && query.data && !query.isFetching) {
      focusResults.current = false;
      resultsHeading.current?.focus({ preventScroll: true });
    }
  }, [query.data, query.isFetching]);
  function done(record: RoomReservation) {
    setSelection(null);
    setSuccess(record);
    setPurpose("");
    if (record.status === "confirmed")
      notify.success(`Room ${record.roomCode ?? "reservation"} reserved.`);
    else
      notify.info(
        record.status === "cancelled"
          ? "This request was already cancelled. Check My reservations."
          : "This reservation has already ended.",
      );
    requestAnimationFrame(() => resultsHeading.current?.focus({ preventScroll: true }));
  }
  return (
    <>
      <p className="mb-5 max-w-3xl text-sm leading-relaxed text-muted">
        Book up to {durationLabel(policy.maxDurationMinutes)} at a time, {policy.advanceDays} days
        ahead. You may hold {policy.maxUpcomingBookings} upcoming or ongoing reservations, including
        future pending hall requests. All times are in Cairo.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="border-b border-line pb-6"
        aria-label={hall ? "Find available halls" : "Find available rooms"}
      >
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <RoomMonthCalendar
              value={date || today}
              onChange={setDate}
              today={today}
              min={today}
              max={lastDate}
              automaticResults
            />
          </div>
          <div className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="room-date" className={detailLabel}>
                  Date (Cairo)
                </label>
                <input
                  id="room-date"
                  className={fieldInput}
                  type="date"
                  value={date}
                  min={today}
                  max={lastDate}
                  required
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="room-duration" className={detailLabel}>
                  Duration
                </label>
                <select
                  id="room-duration"
                  className={fieldInput}
                  value={duration}
                  onChange={(event) => setDuration(Number(event.target.value))}
                >
                  {!durations.includes(duration) && (
                    <option value={duration} disabled>
                      Choose a new duration
                    </option>
                  )}
                  {durations.map((value) => (
                    <option key={value} value={value}>
                      {durationLabel(value)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="room-attendance" className={detailLabel}>
                  Number of people
                </label>
                <input
                  id="room-attendance"
                  className={fieldInput}
                  type="number"
                  min={1}
                  max={10000}
                  step={1}
                  required
                  inputMode="numeric"
                  value={attendance}
                  onChange={(event) => setAttendance(event.target.value)}
                />
              </div>
              <div>
                <RoomFacilityPicker
                  label="Required facilities (optional)"
                  value={facilities}
                  onChange={setFacilities}
                />
              </div>
            </div>
            {validationError && (
              <p role="alert" className="mt-3 text-sm text-red-800">
                {validationError}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {submitted && (
                <button
                  type="button"
                  className={glassButton}
                  disabled={query.isFetching || dirty}
                  onClick={() => void query.refetch()}
                >
                  Refresh availability
                </button>
              )}
            </div>
          </div>
        </div>
      </form>
      {hallSuccess && (
        <p role="status" className="mt-5 border border-line bg-wash p-4 text-sm">
          {hallSuccess.roomCode}:{" "}
          {hallSuccess.status === "pending"
            ? "request submitted for staff approval; the hall is not reserved"
            : hallSuccess.status}
          .{" "}
          <Link to="/rooms/hall-requests" className="underline">
            View hall requests
          </Link>
        </p>
      )}
      {success && (
        <div role="status" className="mt-5 rounded-lg border border-line bg-wash p-4 text-sm">
          <p className="font-semibold">
            {success.status === "confirmed"
              ? `Room ${success.roomCode ?? "reservation"} reserved`
              : success.status === "cancelled"
                ? "This reservation was cancelled"
                : "This reservation has ended"}
          </p>
          <p className="mt-1">
            {roomDate(success.startsAt)} · {roomTime(success.startsAt)}–{roomTime(success.endsAt)}
          </p>
          <Link
            to="/rooms/reservations"
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-secondary underline"
          >
            View My reservations
          </Link>
        </div>
      )}
      {submitted && (
        <section
          className="mt-6 min-h-40"
          aria-labelledby="room-results-title"
          aria-busy={query.isFetching}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="room-results-title"
              ref={resultsHeading}
              tabIndex={-1}
              className="text-lg font-semibold"
            >
              Available {hall ? "halls" : "rooms"}
            </h2>
            {query.data && (
              <p role="status" className="text-sm text-muted">
                {query.data.total}{" "}
                {hall
                  ? query.data.total === 1
                    ? "hall"
                    : "halls"
                  : query.data.total === 1
                    ? "room"
                    : "rooms"}{" "}
                · {submitted.date} · Cairo time
              </p>
            )}
          </div>
          <p className="mt-2 text-sm font-medium">{calendarDateLabel(submitted.date)}</p>
          {query.isFetching && !query.isPending && (
            <p role="status" className="mt-3 text-sm text-muted">
              Refreshing availability…
            </p>
          )}
          <div className="mt-3">
            <QueryState
              pending={query.isPending}
              error={query.isError}
              retry={() => query.refetch()}
              variant="compact"
              pendingMessage={hall ? "Checking available halls…" : "Checking available rooms…"}
              errorMessage={roomErrorMessage(
                query.error,
                "Could not load room availability. Please try again.",
              )}
            />
          </div>
          {query.data && !query.isError && (
            <>
              {query.data.items.length === 0 && (
                <p className="py-7 text-sm text-muted">
                  No {hall ? "halls" : "rooms"} match these filters. Try another date, duration or
                  set of facilities.
                </p>
              )}
              {query.data.items.map((room) => (
                <RoomResult
                  key={`${room.id}:${submitted.date}:${submitted.durationMinutes}`}
                  room={room}
                  hall={hall}
                  duration={submitted.durationMinutes ?? policy.incrementMinutes}
                  attendance={submitted.attendance ?? 1}
                  policy={policy}
                  now={now}
                  disabled={dirty || query.isFetching}
                  onSelect={setSelection}
                />
              ))}
              <RoomPagination
                offset={offset}
                count={query.data.items.length}
                total={query.data.total}
                limit={10}
                pending={query.isFetching}
                onPage={(value) => {
                  focusResults.current = true;
                  setOffset(value);
                }}
              />
            </>
          )}
        </section>
      )}
      {selection && (
        <BookingDialog
          {...(hall
            ? {
                requestHall: async (body: HallBooking) => {
                  const record = await submitHallRequest(body);
                  if (eventId) {
                    void cache.invalidateQueries({ queryKey: eventQueryKey, refetchType: "none" });
                    void cache.invalidateQueries({ queryKey: ["rooms"] });
                    notify.success("Hall request submitted.");
                    navigate(`/events/${eventId}`);
                    return;
                  }
                  setHallSuccess(record);
                  setSelection(null);
                  setPurpose("");
                  await cache.invalidateQueries({ queryKey: ["rooms"] });
                  requestAnimationFrame(() => resultsHeading.current?.focus());
                },
              }
            : {})}
          selection={selection}
          eventId={eventId}
          purpose={purpose}
          setPurpose={setPurpose}
          onClose={() => setSelection(null)}
          onDone={done}
          onStale={() => {
            void query.refetch();
          }}
        />
      )}
    </>
  );
}
