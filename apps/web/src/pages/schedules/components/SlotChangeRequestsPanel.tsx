import {
  useMySlotChangeRequests,
  type MySlotChangeRequestView,
} from "../../../shared/api/requests";
import type { CalendarSession } from "../../../shared/api/schedules";
import { formatInstant } from "../../../shared/ui/labels";
import { glassButton, glassPanel } from "../../../shared/ui/styles";
import { calendarDays } from "../calendar";

const requestStatusStyles: Record<MySlotChangeRequestView["status"], string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-700",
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

function SlotChangeRequestRow({ request }: { request: MySlotChangeRequestView }) {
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
        <span
          className={`rounded-md border px-3 py-1 text-xs font-semibold ${requestStatusStyles[request.status]}`}
        >
          {request.status}
        </span>
      </header>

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

  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="slot-change-requests-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="slot-change-requests-title" className="text-lg font-bold text-ink">
            Slot-change requests
          </h2>
          <p className="mt-1 text-sm text-muted">Review their status and any staff response.</p>
        </div>
        {requestsQuery.data && (
          <span className="text-sm text-muted">
            {requestsQuery.data.length} {requestsQuery.data.length === 1 ? "request" : "requests"}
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
      {requestsQuery.data?.length === 0 && (
        <p className="mt-5 text-sm text-muted">You have not submitted any slot-change requests.</p>
      )}
      {requestsQuery.data && requestsQuery.data.length > 0 && (
        <div className="mt-5">
          {requestsQuery.data.map((request) => (
            <SlotChangeRequestRow key={request.id} request={request} />
          ))}
        </div>
      )}
    </section>
  );
}
