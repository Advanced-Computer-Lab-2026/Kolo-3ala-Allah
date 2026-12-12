import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { advisorEventQuery, advisorEventsQuery, type AdvisorEvent } from "../../shared/api/events";
import { Dialog } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import { notify } from "../../shared/ui/messages";
import { QueryState } from "../../shared/ui/QueryState";
import { PanelBody, PanelHeader } from "../../shared/ui/SidePanel";
import {
  badge,
  contentPanel,
  sectionHeading,
  glassButton,
  iconLean,
  primaryButton,
  textLink,
} from "../../shared/ui/styles";
import { HallDecisionDialog } from "../rooms/components/HallDecisionDialog";
import { CancelRoomDialog } from "../rooms/components/CancelRoomDialog";
import { roomDate, roomDateTimeRange, roomSlotTime } from "../rooms/time";
import { EventForm } from "./EventForm";

export function focusDrawerTitle() {
  document.getElementById("events-drawer-title")?.focus({ preventScroll: true });
}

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

export function EventsDrawer({
  userId,
  selection,
  onSelect,
  onClose,
}: {
  userId: string;
  selection: string;
  onSelect: (eventId: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      labelledBy="events-drawer-title"
      placement="drawer"
      className="max-w-xl"
      onClose={onClose}
    >
      {selection === "all" ? (
        <EventList userId={userId} onSelect={onSelect} />
      ) : (
        <EventDetail
          key={selection}
          userId={userId}
          eventId={selection}
          onBack={() => onSelect("all")}
        />
      )}
    </Dialog>
  );
}

function EventList({ userId, onSelect }: { userId: string; onSelect: (eventId: string) => void }) {
  const query = useQuery(advisorEventsQuery(userId));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PanelHeader titleId="events-drawer-title" title="Events" closeLabel="Close events" />
      <PanelBody>
        <button className={primaryButton} onClick={() => setCreating(true)}>
          Create event
        </button>
        <QueryState
          pending={query.isPending}
          error={query.isError}
          retry={query.refetch}
          variant="compact"
          pendingMessage="Loading your events…"
          errorMessage="Could not load your events."
        />
        {query.data &&
          !query.isError &&
          (query.data.items.length ? (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {query.data.items.map((event) => {
                const slot = event.booking.reservation ?? event.booking.request;
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(event.id)}
                      aria-labelledby={`event-title-${event.id}`}
                      aria-describedby={`event-booking-${event.id}`}
                      className="group flex min-h-11 w-full min-w-0 items-center gap-2 px-2 py-2.5 text-left transition-colors duration-150 hover:bg-wash focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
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
                                {roomDate(slot.startsAt)} · {roomSlotTime(slot.startsAt)}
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
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">You haven’t created any events yet.</p>
          ))}
      </PanelBody>
      {creating && (
        <EventForm
          userId={userId}
          onClose={() => setCreating(false)}
          onDone={(event) => {
            setCreating(false);
            onSelect(event.id);
          }}
        />
      )}
    </>
  );
}

function EventDetail({
  userId,
  eventId,
  onBack,
}: {
  userId: string;
  eventId: string;
  onBack: () => void;
}) {
  const validId = /^[a-f\d]{24}$/i.test(eventId);
  const query = useQuery({ ...advisorEventQuery(userId, eventId), enabled: validId });
  const [editing, setEditing] = useState(false);
  const [withdraw, setWithdraw] = useState<AdvisorEvent["booking"]["request"]>(null);
  const [cancel, setCancel] = useState<AdvisorEvent["booking"]["reservation"]>(null);
  const event = query.isError ? undefined : query.data;
  const booking = event?.booking;
  const request = booking?.request;
  const reservation = booking?.reservation;
  const slot = reservation ?? request;
  function restoreHeading() {
    requestAnimationFrame(focusDrawerTitle);
  }
  return (
    <>
      <PanelHeader
        titleId="events-drawer-title"
        title={event?.title ?? "Event details"}
        closeLabel="Close events"
        live
      />
      <PanelBody>
        <button type="button" className={`${textLink} min-h-11`} onClick={onBack}>
          <Icon name="chevronLeft" />
          Back to events
        </button>
        {!validId && (
          <p className="mt-2 text-sm" role="alert">
            This event link is invalid.
          </p>
        )}
        <QueryState
          pending={validId && query.isPending}
          error={query.isError}
          retry={query.refetch}
          variant="compact"
          pendingMessage="Loading event…"
          errorMessage={query.error?.message ?? "Could not load this event."}
        />
        {event && booking && (
          <>
            <div className="my-2">
              <button className={glassButton} onClick={() => setEditing(true)}>
                Edit event
              </button>
            </div>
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
                  <p>{roomDateTimeRange(slot.startsAt, slot.endsAt)}</p>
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
                    to={`/rooms/reservations?reservation=${reservation.id}`}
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
      </PanelBody>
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
    </>
  );
}
