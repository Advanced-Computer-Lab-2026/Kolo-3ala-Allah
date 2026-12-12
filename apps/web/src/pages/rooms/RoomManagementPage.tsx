import { useRef, useState } from "react";
import { Link } from "react-router";
import type { RoomCandidate, StaffRoom } from "../../shared/api/staff-rooms";
import { getStaffRoom } from "../../shared/api/staff-rooms";
import { QueryState } from "../../shared/ui/QueryState";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import { notify } from "../../shared/ui/messages";
import {
  badge,
  detailLabel,
  fieldInput,
  glassButton,
  pageIntro,
  pageTitle,
  primaryButton,
} from "../../shared/ui/styles";
import { useRoomDiscovery, useStaffRooms } from "./staff-queries";
import { StaffRoomsOnly } from "./components/StaffRoomsOnly";
import { RoomNavigation } from "./components/RoomNavigation";
import { StaffRoomPicker } from "./components/StaffRoomPicker";
import { StaffRoomError } from "./components/StaffRoomError";
import { RoomEditorDialog } from "./components/RoomEditorDialog";
import { ReviewRoomDialog } from "./components/ReviewRoomDialog";
import { RoomPagination } from "./components/RoomPagination";
import { distinctRoomLabels, weekDays } from "./staff-time";

export function RoomManagementPage() {
  return (
    <StaffRoomsOnly>
      <RoomCatalogue />
    </StaffRoomsOnly>
  );
}
function RoomCatalogue() {
  const [tab, setTab] = useState<"catalogue" | "discovery">("catalogue"),
    [status, setStatus] = useState<"active" | "archived" | "all">("active"),
    [offset, setOffset] = useState(0),
    [searchText, setSearchText] = useState({ catalogue: "", discovery: "" }),
    [searchQuery, setSearchQuery] = useState({ catalogue: "", discovery: "" });
  const rooms = useStaffRooms({
      status,
      offset,
      limit: 10,
      ...(searchQuery.catalogue ? { q: searchQuery.catalogue } : {}),
    }),
    candidates = useRoomDiscovery(offset, tab === "discovery", searchQuery.discovery);
  const [editor, setEditor] = useState<{
      room: StaffRoom | null;
      candidate?: RoomCandidate;
    } | null>(null),
    [review, setReview] = useState<StaffRoom | null>(null),
    [assign, setAssign] = useState<RoomCandidate | null>(null),
    [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  function saved(room: StaffRoom) {
    setEditor(null);
    if (room.active) setReview(room);
    setNotice(
      `${room.code} saved. ${room.active ? "Choose booking permissions after checking calculated availability." : "The room is archived."}`,
    );
    notify.success(`${room.code} saved.`);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const query = tab === "catalogue" ? rooms : candidates;
  return (
    <div className="mx-auto max-w-6xl">
      <header className={pageIntro}>
        <h1 className={pageTitle} tabIndex={-1} ref={heading}>
          Manage rooms
        </h1>
        <button className={primaryButton} type="button" onClick={() => setEditor({ room: null })}>
          Add a room
        </button>
      </header>
      <RoomNavigation staff />
      <div role="group" aria-label="Room catalogue views" className="mb-4 flex flex-wrap gap-2">
        {[
          ["catalogue", "Room catalogue"],
          ["discovery", "Discovered teaching rooms"],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={`${glassButton} aria-pressed:border-accent aria-pressed:bg-wash`}
            aria-pressed={tab === value}
            onClick={() => {
              setTab(value as typeof tab);
              setOffset(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form
        aria-label={
          tab === "catalogue" ? "Search room catalogue" : "Search discovered teaching rooms"
        }
        className="mb-5 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const next = searchText[tab].trim();
          if (next === searchQuery[tab] && offset === 0) void query.refetch();
          setSearchQuery((current) => ({ ...current, [tab]: next }));
          setOffset(0);
        }}
      >
        {tab === "catalogue" ? (
          <div className="w-full sm:w-60">
            <label htmlFor="room-catalogue-status" className={detailLabel}>
              Room status
            </label>
            <select
              id="room-catalogue-status"
              className={fieldInput}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as typeof status);
                setOffset(0);
              }}
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </select>
          </div>
        ) : (
          <p className="max-w-3xl text-sm text-muted">
            Unmapped labels from teaching schedules. Supply verified capacity and room details
            before enabling a room, or assign the labels to an existing room.
          </p>
        )}
        <div className="min-w-0 flex-1 basis-60">
          <label htmlFor="room-catalogue-search" className={detailLabel}>
            {tab === "catalogue" ? "Search rooms" : "Search teaching-room labels"}
          </label>
          <input
            id="room-catalogue-search"
            type="search"
            className={fieldInput}
            maxLength={200}
            value={searchText[tab]}
            onChange={(event) =>
              setSearchText((current) => ({ ...current, [tab]: event.target.value }))
            }
            placeholder={
              tab === "catalogue" ? "Room code, building or teaching label" : "Teaching-room label"
            }
          />
        </div>
        <button className={glassButton} type="submit" disabled={query.isFetching}>
          Search
        </button>
      </form>
      {notice && (
        <p role="status" className="mb-4 rounded-lg border border-line bg-wash p-4 text-sm">
          {notice}
        </p>
      )}
      <QueryState pending={query.isPending} error={query.isError} retry={() => query.refetch()} />
      {tab === "catalogue" && rooms.data && !rooms.isError && (
        <>
          <p className="text-sm text-muted">
            {rooms.data.total} {rooms.data.total === 1 ? "room" : "rooms"}
          </p>
          <ul className="mt-3 divide-y divide-divider rounded-lg border border-divider bg-white px-3 sm:px-4">
            {rooms.data.items.map((room) => (
              <li
                key={room.id}
                className="grid min-w-0 gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-lg font-bold text-ink">{room.code}</h2>
                    <span className={room.bookable ? badge.success : badge.neutral}>
                      {!room.active
                        ? "Archived"
                        : room.bookable
                          ? "Bookable"
                          : "Closed to bookings"}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-sm text-muted">
                    {room.building} · {room.capacity} people
                  </p>
                  <p className="mt-2 break-words text-sm">
                    {room.facilities.join(" · ") || "No facilities recorded"}
                  </p>
                  <p className="mt-2 break-words text-xs text-muted">
                    Teaching labels: {distinctRoomLabels(room).join(" · ")}
                  </p>
                  <ul className="mt-2 text-xs text-muted">
                    {room.openingHours.map((hour, index) => (
                      <li key={index}>
                        {weekDays[hour.day]} {hour.startTime}–{hour.endTime} · Cairo
                      </li>
                    ))}
                  </ul>
                  {!room.openingHours.length && (
                    <p className="mt-2 text-xs text-muted">No opening hours recorded.</p>
                  )}
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <button
                    type="button"
                    className={glassButton}
                    disabled={query.isFetching}
                    onClick={() => setEditor({ room })}
                    aria-label={`Edit ${room.code}`}
                  >
                    Edit
                  </button>
                  {room.active && (
                    <button
                      type="button"
                      className={glassButton}
                      disabled={query.isFetching}
                      onClick={() => setReview(room)}
                      aria-label={`Review ${room.code}`}
                    >
                      Availability and permissions
                    </button>
                  )}
                  <Link
                    className={glassButton}
                    to={`/room-management/closures?room=${encodeURIComponent(room.id)}`}
                  >
                    Closures<span className="sr-only"> for {room.code}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          {!rooms.data.items.length && (
            <p className="py-7 text-sm text-muted">No rooms in this view.</p>
          )}
        </>
      )}
      {tab === "discovery" && candidates.data && !candidates.isError && (
        <>
          <p className="text-sm text-muted">
            {candidates.data.total} unmapped teaching-room{" "}
            {candidates.data.total === 1 ? "label" : "labels"}
          </p>
          <ul className="mt-3 divide-y divide-divider rounded-lg border border-divider bg-white px-3 sm:px-4">
            {candidates.data.items.map((candidate) => (
              <li
                key={candidate.label}
                className="flex min-w-0 flex-wrap items-start justify-between gap-4 py-5"
              >
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-bold text-ink">{candidate.label}</h2>
                  <p className="mt-2 break-words text-sm text-muted">
                    {candidate.aliases.join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={glassButton}
                    onClick={() => setEditor({ room: null, candidate })}
                  >
                    Create room<span className="sr-only"> from {candidate.label}</span>
                  </button>
                  <button
                    type="button"
                    className={glassButton}
                    onClick={() => setAssign(candidate)}
                  >
                    Assign to existing room<span className="sr-only">: {candidate.label}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {!candidates.data.items.length && (
            <p className="py-7 text-sm text-muted">No unmapped teaching-room labels.</p>
          )}
        </>
      )}
      {query.data && !query.isError && (
        <RoomPagination
          offset={offset}
          count={query.data.items.length}
          total={query.data.total}
          limit={10}
          pending={query.isFetching}
          onPage={setOffset}
        />
      )}
      {editor && (
        <RoomEditorDialog
          key={editor.room?.id ?? editor.candidate?.label ?? "new"}
          room={editor.room}
          candidate={editor.candidate}
          onClose={() => setEditor(null)}
          onDone={saved}
        />
      )}
      {review && (
        <ReviewRoomDialog
          room={review}
          onClose={() => setReview(null)}
          onDone={(mode) => {
            setNotice(
              mode === "all-free" && review.locationType !== "lecture-hall"
                ? `${review.code} is enabled for booking.`
                : `${review.code} booking permissions saved.`,
            );
            setReview(null);
            requestAnimationFrame(() => heading.current?.focus());
          }}
        />
      )}
      {assign && (
        <AssignRoomLabel
          candidate={assign}
          onClose={() => setAssign(null)}
          onSelect={(room) => {
            const candidate = assign;
            setAssign(null);
            setEditor({ room, candidate });
          }}
        />
      )}
    </div>
  );
}
function AssignRoomLabel({
  candidate,
  onClose,
  onSelect,
}: {
  candidate: RoomCandidate;
  onClose: () => void;
  onSelect: (room: StaffRoom) => void;
}) {
  const [id, setId] = useState(""),
    [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState(false),
    busy = useRef(false);
  async function open() {
    if (!id || busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      onSelect(await getStaffRoom(id));
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      labelledBy="assign-room-title"
      onClose={onClose}
      dismissible={!pending}
      className="max-w-lg"
    >
      <h2 id="assign-room-title" className="break-words text-xl font-semibold">
        Assign {candidate.label}
      </h2>
      <p className="my-4 text-sm text-muted">
        Choose the physical room these labels refer to. Review the added labels in the room editor
        before saving.
      </p>
      <StaffRoomPicker
        value={id}
        onChange={setId}
        label="Existing room"
        allOption="Choose a room"
        disabled={pending}
      />
      <StaffRoomError error={error} />
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <DialogClose className={glassButton} disabled={pending}>
          Close
        </DialogClose>
        <button
          type="button"
          className={primaryButton}
          disabled={!id || pending}
          onClick={() => void open()}
        >
          Open room editor
        </button>
      </div>
    </Dialog>
  );
}
