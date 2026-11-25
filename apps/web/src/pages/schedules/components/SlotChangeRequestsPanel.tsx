import { useState } from "react";
import {
  useMySlotChangeRequests,
  type MySlotChangeRequestView,
} from "../../../shared/api/requests";
import { withdrawSlotChangeRequest } from "../../../shared/api/slot-change-requests";
import type { CalendarSession } from "../../../shared/api/schedules";
import { formatInstant } from "../../../shared/ui/labels";
import { badge, glassButton, glassPanel, pulseDot, spinner } from "../../../shared/ui/styles";
import { calendarDays } from "../calendar";

const requestStatusBadges: Record<MySlotChangeRequestView["status"], string> = {
  Pending: badge.warning,
  Approved: badge.success,
  Rejected: badge.danger,
  Withdrawn: badge.neutral,
};

function SlotDetails({ title, slot }: { title: string; slot: CalendarSession }) {
  const day = calendarDays.find((entry) => entry.day === slot.day)?.name ?? "Day unavailable";
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-muted">{title}</p>
      <p className="mt-1 text-sm font-medium text-ink">
        Group {slot.groupNumber} · {day}, {slot.startTime}–{slot.endTime}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {slot.room} · Session {slot.sessionNumber}
      </p>
    </div>
  );
}

function SlotChangeRequestRow({
  request,
  onWithdraw,
  isWithdrawing,
  withdrawError,
}: {
  request: MySlotChangeRequestView;
  onWithdraw: () => void;
  isWithdrawing: boolean;
  withdrawError: string | null;
}) {
  return (
    <article className="border-t border-line py-5 first:border-t-0 first:pt-0 last:pb-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-ink">
            {request.course.name} <span className="font-semibold">({request.course.code})</span>
          </h3>
          <p className="mt-1 text-xs text-muted">
            {request.componentType[0]!.toUpperCase() + request.componentType.slice(1)} · submitted{" "}
            {formatInstant(request.submittedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={requestStatusBadges[request.status]}>
            {request.status === "Pending" && <span aria-hidden="true" className={pulseDot} />}
            {request.status}
          </span>
          {request.status === "Pending" && (
            <button
              type="button"
              className={`${glassButton} min-h-11`}
              disabled={isWithdrawing}
              onClick={onWithdraw}
            >
              {isWithdrawing && <span aria-hidden="true" className={spinner} />}
              {isWithdrawing ? "Withdrawing…" : "Withdraw"}
            </button>
          )}
        </div>
      </header>

      {withdrawError && (
        <p className="mt-3 text-sm text-rose-700 motion-safe:animate-rise" role="alert">
          {withdrawError}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <SlotDetails title="Current slot" slot={request.currentSlot} />
        {request.status === "Approved" && request.replacementSlot && (
          <SlotDetails title="Approved replacement slot" slot={request.replacementSlot} />
        )}
      </div>

      {request.preferenceNote && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs font-semibold text-muted">Your preference</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {request.preferenceNote}
          </p>
        </div>
      )}

      {request.responseNote && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs font-semibold text-muted">Advisor or Coordinator response</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {request.responseNote}
          </p>
        </div>
      )}
    </article>
  );
}

export function SlotChangeRequestsPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const requestsQuery = useMySlotChangeRequests(true, refreshKey);
  const [withdrawnRequestIds, setWithdrawnRequestIds] = useState<Set<string>>(() => new Set());
  const [withdrawPendingIds, setWithdrawPendingIds] = useState<Set<string>>(() => new Set());
  const [withdrawError, setWithdrawError] = useState<{ requestId: string; message: string } | null>(
    null,
  );
  const requests = requestsQuery.data?.map((request) =>
    withdrawnRequestIds.has(request.id) ? { ...request, status: "Withdrawn" as const } : request,
  );

  async function handleWithdraw(requestId: string) {
    setWithdrawPendingIds((current) => new Set(current).add(requestId));
    setWithdrawError(null);
    try {
      await withdrawSlotChangeRequest(requestId);
      setWithdrawnRequestIds((current) => new Set(current).add(requestId));
      void requestsQuery.refetch();
    } catch (error) {
      setWithdrawError({
        requestId,
        message:
          error instanceof Error
            ? error.message
            : "Could not withdraw this slot-change request. Please try again.",
      });
      void requestsQuery.refetch();
    } finally {
      setWithdrawPendingIds((current) => {
        const pending = new Set(current);
        pending.delete(requestId);
        return pending;
      });
    }
  }

  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="slot-change-requests-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="slot-change-requests-title" className="text-lg font-bold text-ink">
            Slot-change requests
          </h2>
          <p className="mt-1 text-sm text-muted">Review their status and any staff response.</p>
        </div>
        {requests && (
          <span className="text-sm text-muted">
            {requests.length} {requests.length === 1 ? "request" : "requests"}
          </span>
        )}
      </div>

      {requestsQuery.isPending && (
        <p className="mt-5 text-sm text-muted" role="status">
          Loading your slot-change requests…
        </p>
      )}
      {requestsQuery.isError && (
        <div className="mt-5" role="alert">
          <p className="text-sm text-rose-700">{requestsQuery.error.message}</p>
          <button
            type="button"
            className={`${glassButton} mt-3`}
            onClick={() => requestsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}
      {requests?.length === 0 && (
        <p className="mt-5 text-sm text-muted">You have not submitted any slot-change requests.</p>
      )}
      {requests && requests.length > 0 && (
        <div className="mt-5">
          {requests.map((request) => (
            <SlotChangeRequestRow
              key={request.id}
              request={request}
              onWithdraw={() => void handleWithdraw(request.id)}
              isWithdrawing={withdrawPendingIds.has(request.id)}
              withdrawError={withdrawError?.requestId === request.id ? withdrawError.message : null}
            />
          ))}
        </div>
      )}
    </section>
  );
}
