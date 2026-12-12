import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import type { RoomBlock, RoomBlockFilters } from "../../shared/api/staff-rooms";
import { QueryState } from "../../shared/ui/QueryState";
import {
  badge,
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  pageIntro,
  pageTitle,
  primaryButton,
} from "../../shared/ui/styles";
import { useRemoveStaffBlock, useStaffBlocks } from "./staff-queries";
import { StaffRoomsOnly } from "./components/StaffRoomsOnly";
import { RoomNavigation } from "./components/RoomNavigation";
import { StaffRoomPicker } from "./components/StaffRoomPicker";
import { RoomBlockDialog } from "./components/RoomBlockDialog";
import { StaffReasonDialog } from "./components/StaffReasonDialog";
import { RoomPagination } from "./components/RoomPagination";
import { roomDate, roomTime, useRoomNow } from "./time";

export function RoomClosuresPage() {
  return (
    <StaffRoomsOnly>
      <ClosuresContent />
    </StaffRoomsOnly>
  );
}
function ClosuresContent() {
  const [params] = useSearchParams(),
    initialRoom = /^[a-f\d]{24}$/i.test(params.get("room") ?? "") ? params.get("room")! : "";
  const [roomId, setRoomId] = useState(initialRoom),
    [view, setView] = useState<"all" | "upcoming" | "history">("upcoming"),
    [dateFrom, setDateFrom] = useState(""),
    [dateTo, setDateTo] = useState(""),
    [offset, setOffset] = useState(0),
    [filters, setFilters] = useState<RoomBlockFilters>(
      initialRoom ? { roomId: initialRoom, view: "upcoming" } : { view: "upcoming" },
    );
  const [creating, setCreating] = useState(false),
    [selected, setSelected] = useState<RoomBlock | null>(null),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null),
    query = useStaffBlocks({ ...filters, limit: 10, offset }),
    remove = useRemoveStaffBlock(),
    now = useRoomNow();
  function search(event: FormEvent) {
    event.preventDefault();
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError("Start date must not follow end date.");
      return;
    }
    setError("");
    setOffset(0);
    setFilters({
      view,
      ...(roomId ? { roomId } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
    });
  }
  function done(message: string) {
    setCreating(false);
    setSelected(null);
    setNotice(message);
    setOffset(0);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <div className="mx-auto max-w-6xl">
      <header className={pageIntro}>
        <h1 className={pageTitle} ref={heading} tabIndex={-1}>
          Room closures
        </h1>
        <button type="button" className={primaryButton} onClick={() => setCreating(true)}>
          Create closure
        </button>
      </header>
      <RoomNavigation staff />
      <form
        onSubmit={search}
        aria-label="Filter room closures"
        className="mb-6 space-y-4 border-b border-line pb-5"
      >
        <div className={filterGrid}>
          <StaffRoomPicker value={roomId} onChange={setRoomId} />
          <div>
            <label htmlFor="closure-view" className={detailLabel}>
              Closure view
            </label>
            <select
              id="closure-view"
              className={fieldInput}
              value={view}
              onChange={(event) => setView(event.target.value as typeof view)}
            >
              <option value="upcoming">Upcoming and ongoing</option>
              <option value="history">Completed and removed</option>
              <option value="all">All closures</option>
            </select>
          </div>
          <div>
            <label htmlFor="closure-from" className={detailLabel}>
              From date (Cairo)
            </label>
            <input
              id="closure-from"
              className={fieldInput}
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="closure-to" className={detailLabel}>
              Through date (Cairo)
            </label>
            <input
              id="closure-to"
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
          <button className={primaryButton} type="submit" disabled={query.isFetching}>
            Apply closure filters
          </button>
          <button
            className={glassButton}
            type="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Refresh closures
          </button>
        </div>
      </form>
      {notice && (
        <p role="status" className="mb-4 rounded-lg border border-line bg-wash p-4 text-sm">
          {notice}
        </p>
      )}
      <QueryState pending={query.isPending} error={query.isError} retry={() => query.refetch()} />
      {query.data && !query.isError && (
        <section aria-label="Room closure records" aria-busy={query.isFetching}>
          <p className="text-sm text-muted">
            {query.data.total} {query.data.total === 1 ? "closure" : "closures"} · Cairo times
          </p>
          <ul className="mt-3 divide-y divide-divider rounded-lg border border-divider bg-white px-3 sm:px-4">
            {query.data.items.map((block) => {
              const status = !block.active
                ? "Removed"
                : Date.parse(block.endsAt) <= now
                  ? "Completed"
                  : Date.parse(block.startsAt) <= now
                    ? "Ongoing"
                    : "Upcoming";
              return (
                <li
                  key={block.id}
                  className="grid min-w-0 gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-lg font-bold text-ink">
                        {block.roomCode ?? "Room details unavailable"}
                      </h2>
                      <span
                        className={
                          status === "Upcoming" || status === "Ongoing"
                            ? badge.accent
                            : badge.neutral
                        }
                      >
                        {status}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-sm text-muted">
                      {block.building ?? "Building not recorded"}
                    </p>
                    <p className="mt-2 text-sm">
                      {roomDate(block.startsAt)} {roomTime(block.startsAt)} –{" "}
                      {roomDate(block.endsAt)} {roomTime(block.endsAt)}
                    </p>
                    <p className="mt-2 break-words text-sm">
                      {block.reason ?? "Reason not recorded"}
                    </p>
                    <p className="mt-2 break-words text-xs text-muted">
                      Created by{" "}
                      {block.createdByName ?? block.createdByEmail ?? "staff member not recorded"}
                    </p>
                    {!block.active && (
                      <p className="mt-2 break-words text-sm text-muted">
                        Removed by{" "}
                        {block.removedByName ?? block.removedByEmail ?? "staff member not recorded"}
                        : {block.removalReason ?? "Reason not recorded"}
                      </p>
                    )}
                  </div>
                  {block.active && Date.parse(block.endsAt) > now && (
                    <button
                      type="button"
                      className={`${glassButton} self-start`}
                      disabled={query.isFetching}
                      onClick={() => setSelected(block)}
                      aria-label={`Remove closure for ${block.roomCode ?? "this room"} on ${roomDate(block.startsAt)} at ${roomTime(block.startsAt)}`}
                    >
                      Remove closure
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {!query.data.items.length && (
            <p className="py-7 text-sm text-muted">No closures match these filters.</p>
          )}
          <RoomPagination
            offset={offset}
            count={query.data.items.length}
            total={query.data.total}
            limit={10}
            pending={query.isFetching}
            onPage={setOffset}
          />
        </section>
      )}
      {creating && (
        <RoomBlockDialog
          roomId={roomId}
          onClose={() => setCreating(false)}
          onDone={(block) =>
            done(
              `Closure for ${block.roomCode ?? "the room"} created.${block.cancelledReservationCount ? ` ${block.cancelledReservationCount} reservation${block.cancelledReservationCount === 1 ? "" : "s"} cancelled; organizers notified where recorded.` : ""}`,
            )
          }
        />
      )}{" "}
      {selected && (
        <StaffReasonDialog
          title={`Remove closure for ${selected.roomCode ?? "this room"}?`}
          description={
            <>
              {roomDate(selected.startsAt)} {roomTime(selected.startsAt)} –{" "}
              {roomDate(selected.endsAt)} {roomTime(selected.endsAt)} · Cairo. This reopens the
              interval to booking, subject to teaching schedules and reservations. History is
              retained.
            </>
          }
          actionLabel="Remove closure"
          action={(reason) => remove.mutateAsync({ id: selected.id, reason })}
          onClose={() => setSelected(null)}
          onDone={() =>
            done(`Closure for ${selected.roomCode ?? "the room"} removed. History is retained.`)
          }
        />
      )}
    </div>
  );
}
