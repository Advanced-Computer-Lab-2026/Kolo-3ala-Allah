import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "../accounts/session";
import {
  advisorEventQuery,
  advisorEventsQuery,
  eventQueryKey,
  saveAdvisorEvent,
  type AdvisorEvent,
} from "../../shared/api/events";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import { notify } from "../../shared/ui/messages";
import { QueryState } from "../../shared/ui/QueryState";
import {
  badge,
  contentPanel,
  sectionHeading,
  detailLabel,
  fieldInput,
  glassButton,
  iconLean,
  pageTitle,
  primaryButton,
  textLink,
} from "../../shared/ui/styles";
import { HallDecisionDialog } from "../rooms/HallRequestsPage";
import { RoomNavigation } from "../rooms/components/RoomNavigation";
import { CancelRoomDialog } from "../rooms/components/CancelRoomDialog";
import { cairoDate, roomDate, roomTime } from "../rooms/time";

const statusLabels = {
  "not-requested": "No hall requested",
  pending: "Pending staff approval",
  confirmed: "Confirmed",
  rejected: "Request rejected",
  withdrawn: "Request withdrawn",
  cancelled: "Reservation cancelled",
  expired: "Request expired",
  completed: "Reservation completed",
} satisfies Record<AdvisorEvent["booking"]["status"], string>;

function BookingStatus({ status }: { status: AdvisorEvent["booking"]["status"] }) {
  const tone =
    status === "confirmed"
      ? badge.success
      : status === "pending"
        ? badge.warning
        : status === "rejected" || status === "cancelled"
          ? badge.danger
          : badge.neutral;
  return <span className={tone}>{statusLabels[status]}</span>;
}

export function EventsPage() {
  const account = useAccount();
  const { eventId } = useParams();
  if (account.isPending || account.isError) {
    return (
      <QueryState pending={account.isPending} error={account.isError} retry={account.refetch} />
    );
  }
  if (!account.data) return <Navigate to="/login" replace />;
  if (account.data.role !== "advisor") return <Navigate to="/" replace />;
  if (!eventId) return <EventList key={account.data.id} userId={account.data.id} />;
  if (!/^[a-f\d]{24}$/i.test(eventId)) {
    return (
      <div>
        <Link className={glassButton} to="/events">
          Back to events
        </Link>
        <p className="mt-4" role="alert">
          This event link is invalid.
        </p>
      </div>
    );
  }
  return (
    <EventDetail key={`${account.data.id}:${eventId}`} userId={account.data.id} eventId={eventId} />
  );
}

function EventList({ userId }: { userId: string }) {
  const query = useQuery(advisorEventsQuery(userId));
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className={pageTitle}>Events</h1>
        <button className={primaryButton} onClick={() => setCreating(true)}>
          Create event
        </button>
      </header>
      <RoomNavigation />
      <QueryState
        pending={query.isPending}
        error={query.isError}
        retry={query.refetch}
        pendingMessage="Loading your events…"
        errorMessage="Could not load your events."
      />
      {query.data &&
        !query.isError &&
        (query.data.items.length ? (
          <ul className={`${contentPanel} divide-y divide-line`}>
            {query.data.items.map((event) => {
              const slot = event.booking.reservation ?? event.booking.request;
              return (
                <li key={event.id}>
                  <Link
                    to={`/events/${event.id}`}
                    aria-labelledby={`event-title-${event.id}`}
                    aria-describedby={`event-booking-${event.id}`}
                    className="group flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-4 py-2.5 text-left transition-colors duration-150 hover:bg-wash focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
                      <div className="min-w-0">
                        <span
                          id={`event-title-${event.id}`}
                          className="block wrap-anywhere text-sm font-semibold text-ink"
                        >
                          {event.title}
                        </span>
                        {slot && (
                          <span className="mt-1 block wrap-anywhere text-xs text-muted">
                            {slot.roomCode && `${slot.roomCode} · `}
                            <time dateTime={slot.startsAt}>
                              {roomDate(slot.startsAt)} · {roomTime(slot.startsAt)} Cairo
                            </time>
                          </span>
                        )}
                      </div>
                      <span id={`event-booking-${event.id}`}>
                        <BookingStatus status={event.booking.status} />
                      </span>
                    </div>
                    <Icon
                      name="chevronRight"
                      className={`${iconLean} size-4 text-muted motion-reduce:transition-none`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">You haven’t created any events yet.</p>
        ))}
      {creating && (
        <EventForm
          userId={userId}
          onClose={() => setCreating(false)}
          onDone={(event) => {
            setCreating(false);
            navigate(`/events/${event.id}`);
          }}
        />
      )}
    </div>
  );
}

function EventDetail({ userId, eventId }: { userId: string; eventId: string }) {
  const query = useQuery(advisorEventQuery(userId, eventId));
  const [editing, setEditing] = useState(false);
  const [withdraw, setWithdraw] = useState<AdvisorEvent["booking"]["request"]>(null);
  const [cancel, setCancel] = useState<AdvisorEvent["booking"]["reservation"]>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const event = query.isError ? undefined : query.data;
  const booking = event?.booking;
  const request = booking?.request;
  const reservation = booking?.reservation;
  const slot = reservation ?? request;
  function restoreHeading() {
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  return (
    <div className="mx-auto max-w-3xl">
      <Link className={`${textLink} mb-1 min-h-11`} to="/events">
        <Icon name="chevronLeft" />
        Back to events
      </Link>
      <QueryState
        pending={query.isPending}
        error={query.isError}
        retry={query.refetch}
        pendingMessage="Loading event…"
        errorMessage={query.error?.message ?? "Could not load this event."}
      />
      {event && booking && (
        <>
          <header className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1
              ref={heading}
              tabIndex={-1}
              className={`${pageTitle} min-w-0 [overflow-wrap:anywhere]`}
            >
              {event.title}
            </h1>
            <button className={glassButton} onClick={() => setEditing(true)}>
              Edit event
            </button>
          </header>
          {event.description && (
            <p className="mb-4 max-w-prose whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-muted">
              {event.description}
            </p>
          )}
          <section aria-labelledby="event-booking-title" className={contentPanel}>
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
              <h2 id="event-booking-title" className={sectionHeading}>
                Hall booking
              </h2>
              <BookingStatus status={booking.status} />
            </div>
            {slot && (
              <div className="space-y-1 px-4 pt-3 text-sm wrap-anywhere">
                <p>
                  {slot.roomCode ?? request?.roomCode ?? "Hall details unavailable"}
                  {reservation?.building && ` · Building ${reservation.building}`}
                </p>
                <p>
                  <time dateTime={slot.startsAt}>
                    {roomDate(slot.startsAt)} · {roomTime(slot.startsAt)}
                  </time>
                  {" – "}
                  <time dateTime={slot.endsAt}>
                    {cairoDate(Date.parse(slot.startsAt)) !== cairoDate(Date.parse(slot.endsAt)) &&
                      `${roomDate(slot.endsAt)} · `}
                    {roomTime(slot.endsAt)}
                  </time>
                  {" · Cairo"}
                </p>
              </div>
            )}
            {request?.reason && (
              <p className="px-4 pt-2 text-sm wrap-anywhere">
                Request decision reason: {request.reason}
              </p>
            )}
            {reservation?.cancellationReason && (
              <p className="px-4 pt-2 text-sm wrap-anywhere">
                Cancellation reason: {reservation.cancellationReason}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
              {booking.actions.canRequestHall && (
                <Link className={primaryButton} to={`/rooms/halls?eventId=${event.id}`}>
                  Request hall
                </Link>
              )}
              {request && (
                <Link
                  className={`${textLink} min-h-11`}
                  to={`/rooms/hall-requests?request=${request.id}`}
                >
                  View hall request
                </Link>
              )}
              {reservation && (
                <Link
                  className={`${textLink} min-h-11`}
                  to={`/rooms/reservations?date=${cairoDate(Date.parse(reservation.startsAt))}&reservation=${reservation.id}`}
                >
                  View reservation
                </Link>
              )}
              {booking.actions.canWithdrawRequest && request && (
                <button className={glassButton} onClick={() => setWithdraw(request)}>
                  Withdraw request
                </button>
              )}
              {booking.actions.canCancelReservation && reservation && (
                <button className={glassButton} onClick={() => setCancel(reservation)}>
                  Cancel reservation
                </button>
              )}
            </div>
          </section>
        </>
      )}
      {editing && query.data && (
        <EventForm
          userId={userId}
          event={query.data}
          onClose={() => setEditing(false)}
          onDone={() => setEditing(false)}
        />
      )}
      {withdraw && (
        <HallDecisionDialog
          record={withdraw}
          action="withdraw"
          onClose={() => setWithdraw(null)}
          onReload={() => {
            setWithdraw(null);
            void query.refetch();
            restoreHeading();
          }}
          onDone={() => {
            setWithdraw(null);
            notify.success("Hall request withdrawn.");
            restoreHeading();
          }}
        />
      )}
      {cancel && (
        <CancelRoomDialog
          reservation={cancel}
          onClose={() => setCancel(null)}
          onStale={() => {
            void query.refetch();
          }}
          onDone={() => {
            setCancel(null);
            notify.success("Hall reservation cancelled.");
            restoreHeading();
          }}
        />
      )}
    </div>
  );
}

function EventForm({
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
      void cache.invalidateQueries({ queryKey: [...eventQueryKey, userId, "list"] });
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
