import { useAccount } from "../accounts/session";
import { submitHallRequest, type HallRequest } from "../../shared/api/halls";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import { notify } from "../../shared/ui/messages";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  pageIntro,
  pageTitle,
  primaryButton,
} from "../../shared/ui/styles";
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
export function ReserveRoomContent({ hall = false }: { hall?: boolean }) {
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
      {policy.data && <RoomSearchForm policy={policy.data} hall={hall} />}
    </div>
  );
}
export function RoomSearchForm({ policy, hall = false }: { policy: RoomPolicy; hall?: boolean }) {
  const cache = useQueryClient();
  const [hallSuccess, setHallSuccess] = useState<HallRequest | null>(null);
  const now = useRoomNow(),
    today = cairoDate(now),
    lastDate = shiftDate(today, policy.advanceDays);
  const [date, setDate] = useState(today),
    [duration, setDuration] = useState(policy.incrementMinutes),
    [attendance, setAttendance] = useState("1"),
    [facilities, setFacilities] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState<RoomSearch | null>(null),
    [offset, setOffset] = useState(0),
    [error, setError] = useState("");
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
  useEffect(() => {
    if (focusResults.current && query.data && !query.isFetching) {
      focusResults.current = false;
      resultsHeading.current?.focus({ preventScroll: true });
    }
  }, [query.data, query.isFetching]);
  function search(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess(null);
    setHallSuccess(null);
    if (!validDate(date) || date < today || date > lastDate) {
      setError(`Choose a Cairo date from ${today} through ${lastDate}.`);
      return;
    }
    if (!durations.includes(duration)) {
      setError("Booking rules changed. Choose a valid duration.");
      return;
    }
    if (
      !Number.isInteger(Number(attendance)) ||
      Number(attendance) < 1 ||
      Number(attendance) > 10000
    ) {
      setError("Enter a whole number of people between 1 and 10,000.");
      return;
    }
    if (requiredFacilities.length > 30 || requiredFacilities.some((value) => value.length > 200)) {
      setError("Use up to 30 facilities, each no longer than 200 characters.");
      return;
    }
    const next = {
      date,
      durationMinutes: duration,
      attendance: Number(attendance),
      facilities: requiredFacilities,
    };
    focusResults.current = true;
    if (offset === 0 && JSON.stringify(next) === JSON.stringify(submitted)) void query.refetch();
    setOffset(0);
    setSubmitted(next);
  }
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
        onSubmit={search}
        className="border-b border-line pb-6"
        aria-label={hall ? "Find available halls" : "Find available rooms"}
      >
        <div className="mb-5 max-w-lg">
          <RoomMonthCalendar
            value={date || today}
            onChange={setDate}
            today={today}
            min={today}
            max={lastDate}
          />
        </div>
        <div className={filterGrid}>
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
        </div>
        <div className="mt-4">
          <RoomFacilityPicker
            label="Required facilities (optional)"
            value={facilities}
            onChange={setFacilities}
          />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className={primaryButton} disabled={query.isFetching}>
            {query.isFetching
              ? "Searching…"
              : hall
                ? "Find available halls"
                : "Find available rooms"}
          </button>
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
      {!submitted && (
        <p className="py-7 text-sm text-muted">
          Choose a date and duration to find an available {hall ? "hall" : "room"}.
        </p>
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
          {dirty && (
            <p role="status" className="mt-3 text-sm text-amber-900">
              Apply the updated filters to see availability.
            </p>
          )}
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
                requestHall: async (body: import("../../shared/api/rooms").RoomBooking) => {
                  const record = await submitHallRequest(body);
                  setHallSuccess(record);
                  setSelection(null);
                  setPurpose("");
                  await cache.invalidateQueries({ queryKey: ["rooms"] });
                  requestAnimationFrame(() => resultsHeading.current?.focus());
                },
              }
            : {})}
          selection={selection}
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
