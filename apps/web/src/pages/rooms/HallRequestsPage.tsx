import { useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "../accounts/session";
import { getStaffRoom } from "../../shared/api/staff-rooms";
import { RoomApiError, roomErrorMessage } from "../../shared/api/rooms";
import type { HallRequest, HallFilters } from "../../shared/api/halls";
import { advisorEventQuery } from "../../shared/api/events";
import { QueryState } from "../../shared/ui/QueryState";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import {
  badge,
  contentPanel,
  fieldInput,
  glassButton,
  primaryButton,
  pageIntro,
  pageTitle,
  sectionHeading,
} from "../../shared/ui/styles";
import { useHallAction, useHallRequests } from "./hall-queries";
import { ReserveRoomContent } from "./ReserveRoomPage";
import { RoomNavigation } from "./components/RoomNavigation";
import { StaffRoomError } from "./components/StaffRoomError";
import { ReviewRoomDialog } from "./components/ReviewRoomDialog";
import { RoomPagination } from "./components/RoomPagination";
import { cairoDate, roomDate, roomDateTimeRange, roomSlotTime, useRoomNow } from "./time";

function HallAccess({ staff = false, children }: { staff?: boolean; children: ReactNode }) {
  const account = useAccount();
  if (account.isPending || account.isError)
    return (
      <QueryState
        pending={account.isPending}
        error={account.isError}
        retry={() => account.refetch()}
      />
    );
  if (!account.data) return <Navigate to="/login" replace />;
  if (
    !(staff ? ["administrator", "coordinator"] : ["advisor"]).includes(account.data.role) &&
    !(account.data.clubHead && !staff)
  )
    return <Navigate to="/" replace />;
  return children;
}
export function RequestHallPage() {
  return (
    <HallAccess>
      <HallPicker />
    </HallAccess>
  );
}

function HallPicker() {
  const [params] = useSearchParams();
  const eventId = params.get("eventId");
  const account = useAccount().data;
  if (eventId === null) return <ReserveRoomContent hall />;
  if (account?.role !== "advisor") return <Navigate to="/" replace />;
  if (!/^[a-f\d]{24}$/i.test(eventId)) {
    return (
      <div>
        <Link className={glassButton} to="/events">
          Back to events
        </Link>
        <p role="alert" className="mt-4">
          This event link is invalid.
        </p>
      </div>
    );
  }
  return <EventHallPicker key={`${account.id}:${eventId}`} userId={account.id} eventId={eventId} />;
}

function EventHallPicker({ userId, eventId }: { userId: string; eventId: string }) {
  const event = useQuery({
    ...advisorEventQuery(userId, eventId),
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (event.data?.booking.actions.canRequestHall && !event.isError) {
    return <ReserveRoomContent hall event={event.data} />;
  }
  return (
    <div>
      <Link className={`${glassButton} mb-4`} to={`/events/${eventId}`}>
        Back to event
      </Link>
      <QueryState
        pending={event.isPending}
        error={event.isError}
        retry={event.refetch}
        pendingMessage="Loading event…"
        errorMessage={event.error?.message ?? "Could not load this event."}
      />
      {event.data && !event.isError && (
        <p>This event already has an active hall request or reservation.</p>
      )}
    </div>
  );
}
export function HallRequestsPage() {
  return (
    <HallAccess>
      <HallRequestsContent />
    </HallAccess>
  );
}
export function StaffHallRequestsPage() {
  return (
    <HallAccess staff>
      <HallRequestsContent staff />
    </HallAccess>
  );
}
const labels = {
  pending: "Pending approval",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  expired: "Expired",
};
export function HallRequestsContent({ staff = false }: { staff?: boolean }) {
  const [params, setParams] = useSearchParams(),
    target = params.get("request"),
    validTarget = target && /^[a-f\d]{24}$/i.test(target) ? target : null;
  const [status, setStatus] = useState<NonNullable<HallFilters["status"]>>(
      staff ? "pending" : "all",
    ),
    [offset, setOffset] = useState(0);
  const query = useHallRequests(
    {
      status: validTarget ? "all" : status,
      offset: validTarget ? 0 : offset,
      limit: 10,
      ...(validTarget ? { requestId: validTarget } : {}),
    },
    !target || !!validTarget,
  );
  const [selected, setSelected] = useState<{
      record: HallRequest;
      action: "approve" | "reject" | "withdraw";
    } | null>(null),
    [notice, setNotice] = useState("");
  const [inspect, setInspect] = useState<HallRequest | null>(null);
  const inspection = useQuery({
    queryKey: ["rooms", "hall-inspection", inspect?.roomId],
    queryFn: () => getStaffRoom(inspect!.roomId),
    enabled: !!inspect,
    retry: false,
  });
  const heading = useRef<HTMLHeadingElement>(null),
    now = useRoomNow();
  return (
    <div className={staff ? "mx-auto max-w-6xl" : "mx-auto max-w-4xl"}>
      <header className={pageIntro}>
        <h1 className={pageTitle} tabIndex={-1} ref={heading}>
          {staff ? "Hall approval requests" : "My hall requests"}
        </h1>
      </header>
      <RoomNavigation staff={staff} />
      <p className="mb-3 max-w-prose text-sm text-muted">
        Pending requests do not reserve the hall. Approval checks current availability and booking
        limits.
      </p>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="min-w-0 text-sm">
          Status
          <select
            className={fieldInput}
            value={validTarget ? "all" : status}
            onChange={(event) => {
              setParams({});
              setStatus(event.target.value as typeof status);
              setOffset(0);
            }}
          >
            {Object.entries({ all: "All statuses", ...labels }).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className={glassButton}
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Refresh requests
        </button>
        {target && (
          <button
            className={glassButton}
            onClick={() => {
              setParams({});
              setOffset(0);
            }}
          >
            Show all requests
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="mb-4 border border-line bg-wash p-4 text-sm">
          {notice}
        </p>
      )}
      {target && !validTarget ? (
        <p role="alert">This request link is invalid. Choose Show all requests to continue.</p>
      ) : (
        <>
          <QueryState
            pending={query.isPending}
            error={query.isError}
            retry={() => query.refetch()}
          />
          {query.data && !query.isError && (
            <>
              <p className="mb-2 text-sm text-muted">
                {query.data.total} {query.data.total === 1 ? "request" : "requests"}
              </p>
              {query.data.items.length > 0 && (
                <ul className={`${contentPanel} divide-y divide-line px-3 sm:px-4`}>
                  {query.data.items.map((record) => {
                    const current =
                      record.status === "pending" && Date.parse(record.startsAt) <= now
                        ? "expired"
                        : record.status;
                    return (
                      <li key={record.id} className="min-w-0 space-y-2 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className={`${sectionHeading} wrap-anywhere`}>{record.roomCode}</h2>
                          <span
                            className={
                              current === "approved"
                                ? badge.success
                                : current === "rejected"
                                  ? badge.danger
                                  : badge.neutral
                            }
                          >
                            {labels[current]}
                          </span>
                        </div>
                        {staff && record.eventId && (
                          <p className="text-sm [overflow-wrap:anywhere]">
                            Event: {record.eventTitle ?? "Event title unavailable"}
                          </p>
                        )}
                        {staff && (
                          <p className="break-words text-sm">
                            {record.organizerName || "Advisor account unavailable"}
                            {record.organizerEmail && (
                              <span className="text-muted"> · {record.organizerEmail}</span>
                            )}
                          </p>
                        )}
                        <p className="text-sm">
                          {roomDateTimeRange(record.startsAt, record.endsAt)} · {record.attendance}{" "}
                          {record.attendance === 1 ? "person" : "people"}
                        </p>
                        <p className="break-words whitespace-pre-wrap text-sm">{record.purpose}</p>
                        {record.reason && (
                          <p className="break-words text-sm">Reason: {record.reason}</p>
                        )}
                        {record.decidedAt && (
                          <p className="text-xs text-muted">
                            Updated {roomDate(record.decidedAt)} at {roomSlotTime(record.decidedAt)}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {current === "pending" &&
                            (staff ? (
                              <>
                                <button
                                  className={primaryButton}
                                  disabled={query.isFetching}
                                  onClick={() => setSelected({ record, action: "approve" })}
                                >
                                  Approve<span className="sr-only"> {record.roomCode}</span>
                                </button>
                                <button
                                  className={glassButton}
                                  disabled={query.isFetching}
                                  onClick={() => setSelected({ record, action: "reject" })}
                                >
                                  Reject<span className="sr-only"> {record.roomCode}</span>
                                </button>
                              </>
                            ) : (
                              <button
                                className={glassButton}
                                disabled={query.isFetching}
                                onClick={() => setSelected({ record, action: "withdraw" })}
                              >
                                Withdraw<span className="sr-only"> {record.roomCode}</span>
                              </button>
                            ))}
                          {staff && (
                            <button className={glassButton} onClick={() => setInspect(record)}>
                              Inspect availability
                              <span className="sr-only"> for {record.roomCode}</span>
                            </button>
                          )}
                          {record.reservationId && (
                            <Link
                              className={glassButton}
                              to={
                                staff
                                  ? `/room-management/reservations?reservation=${record.reservationId}`
                                  : `/rooms/reservations?reservation=${record.reservationId}`
                              }
                            >
                              View reservation
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {!query.data.items.length && (
                <p className="py-6 text-sm text-muted">
                  {validTarget
                    ? "This request is unavailable or you do not have access to it."
                    : "No hall requests match this status."}
                </p>
              )}
              <RoomPagination
                offset={validTarget ? 0 : offset}
                count={query.data.items.length}
                total={query.data.total}
                limit={10}
                pending={query.isFetching}
                onPage={setOffset}
              />
            </>
          )}
        </>
      )}
      {inspect && !inspection.data && (
        <section className="mt-4">
          <QueryState
            pending={inspection.isPending}
            error={inspection.isError}
            retry={() => inspection.refetch()}
          />
          <button className={glassButton} onClick={() => setInspect(null)}>
            Close inspector
          </button>
        </section>
      )}
      {inspect && inspection.data && (
        <ReviewRoomDialog
          room={inspection.data}
          initialDate={cairoDate(Date.parse(inspect.startsAt))}
          onClose={() => setInspect(null)}
          onDone={() => {
            setInspect(null);
            void query.refetch();
            setNotice("Hall permissions saved. Approval will recheck them.");
          }}
        />
      )}
      {selected && (
        <HallDecisionDialog
          {...selected}
          onClose={() => setSelected(null)}
          onReload={() => {
            setSelected(null);
            void query.refetch();
          }}
          onDone={(record) => {
            setNotice(`${record.roomCode}: ${labels[record.status]}.`);
            setSelected(null);
            requestAnimationFrame(() => heading.current?.focus());
          }}
        />
      )}
    </div>
  );
}
export function HallDecisionDialog({
  record,
  action,
  onClose,
  onReload,
  onDone,
}: {
  record: HallRequest;
  action: "approve" | "reject" | "withdraw";
  onClose: () => void;
  onReload: () => void;
  onDone: (record: HallRequest) => void;
}) {
  const mutation = useHallAction(),
    busy = useRef(false);
  const [reason, setReason] = useState(""),
    [error, setError] = useState<unknown>(null),
    [blocked, setBlocked] = useState(false),
    [uncertain, setUncertain] = useState(false);
  return (
    <Dialog
      labelledBy="hall-decision-title"
      onClose={onClose}
      dismissible={!mutation.isPending}
      className="max-w-lg"
    >
      <h2 id="hall-decision-title" className="break-words text-xl font-semibold">
        {action === "approve" ? "Approve" : action === "reject" ? "Reject" : "Withdraw"}{" "}
        {record.roomCode} request
      </h2>
      <p className="mt-3 text-sm">{roomDateTimeRange(record.startsAt, record.endsAt)}</p>
      <p className="mt-3 text-sm text-muted">
        {action === "approve"
          ? "Approval confirms a reservation if eligibility, availability and booking limits still allow it."
          : "The request and its history will be retained."}
      </p>
      <form
        className="mt-5 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy.current || blocked || (action === "reject" && !reason.trim())) return;
          busy.current = true;
          setError(null);
          try {
            const result = await mutation.mutateAsync(
              action === "withdraw"
                ? { id: record.id, revision: record.revision, decision: "withdraw" }
                : {
                    id: record.id,
                    body:
                      action === "reject"
                        ? { revision: record.revision, decision: "reject", reason: reason.trim() }
                        : { revision: record.revision, decision: "approve" },
                  },
            );
            onDone(result);
          } catch (failure) {
            setError(failure);
            setBlocked(failure instanceof RoomApiError && [403, 404, 409].includes(failure.status));
            setUncertain(!(failure instanceof RoomApiError) || failure.status >= 500);
          } finally {
            busy.current = false;
          }
        }}
      >
        {action === "reject" && (
          <label className="block text-sm">
            Reason for rejection
            <textarea
              className={fieldInput}
              required
              maxLength={500}
              rows={3}
              disabled={mutation.isPending}
              readOnly={uncertain}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        )}
        <StaffRoomError
          error={
            error
              ? roomErrorMessage(error, "Could not save the hall decision. Please try again.")
              : null
          }
        />
        {uncertain && (
          <p className="text-sm text-muted">
            The outcome is uncertain. Retry the same action or reload the current request before
            making another decision.
          </p>
        )}
        {blocked && (
          <button type="button" className={glassButton} onClick={onReload}>
            Reload request
          </button>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <DialogClose className={glassButton} disabled={mutation.isPending}>
            Close
          </DialogClose>
          <button
            type="submit"
            className={primaryButton}
            disabled={blocked || mutation.isPending || (action === "reject" && !reason.trim())}
          >
            {mutation.isPending
              ? "Saving…"
              : action === "approve"
                ? "Approve request"
                : action === "reject"
                  ? "Reject request"
                  : "Withdraw request"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
