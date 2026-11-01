import { Link, Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { QueryState } from "../../shared/ui/QueryState";
import { glassButton, glassPanel, pageIntro, pageTitle } from "../../shared/ui/styles";
import { formatInstant, humanize } from "../../shared/ui/labels";
import { calendarDays } from "../schedules/calendar";
import { useStaffSlotChangeRequests, type StaffSlotChangeRequest } from "./queries";

const statusStyles: Record<StaffSlotChangeRequest["status"], string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-700",
};

function SlotChangeRequestRow({ request }: { request: StaffSlotChangeRequest }) {
  const dayName =
    calendarDays.find((day) => day.day === request.currentSlot.day)?.name ?? "Day unavailable";

  return (
    <article className="border-t border-line py-5 first:border-t-0 first:pt-0">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-sm font-bold text-ink">{request.student.fullName}</h2>
          <p className="mt-1 text-xs text-muted">
            Student ID: {request.student.studentId ?? "Not available"}
          </p>
        </div>
        <span
          className={`rounded-md border px-3 py-1 text-xs font-semibold ${statusStyles[request.status]}`}
        >
          {request.status}
        </span>
      </header>

      <dl className="mt-4 grid min-w-0 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs font-medium text-muted">Course</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-ink">
            {request.course.code} · {request.course.name}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">Component</dt>
          <dd className="mt-1 text-sm text-ink">{humanize(request.componentType)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">Submitted</dt>
          <dd className="mt-1 text-sm text-ink">{formatInstant(request.submittedAt)}</dd>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="text-xs font-medium text-muted">Requested slot</dt>
          <dd className="mt-1 break-words text-sm text-ink">
            {dayName}, {request.currentSlot.startTime}–{request.currentSlot.endTime} · Group{" "}
            {request.currentSlot.groupNumber} · {request.currentSlot.room}
          </dd>
        </div>
        {request.preferenceNote && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium text-muted">Student preference</dt>
            <dd className="mt-1 break-words text-sm text-ink">{request.preferenceNote}</dd>
          </div>
        )}
        {request.responseNote && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium text-muted">Staff response</dt>
            <dd className="mt-1 break-words text-sm text-ink">{request.responseNote}</dd>
          </div>
        )}
        {request.status === "Approved" && request.replacementSlot && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium text-muted">Approved replacement slot</dt>
            <dd className="mt-1 break-words text-sm text-ink">
              {calendarDays.find((day) => day.day === request.replacementSlot?.day)?.name ?? "Day"},{" "}
              {request.replacementSlot.startTime}–{request.replacementSlot.endTime} · Group{" "}
              {request.replacementSlot.groupNumber} · {request.replacementSlot.room}
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}

export function StaffSlotChangeRequestsPage() {
  const account = useAccount();
  const role = account.data?.role;
  const isAdvisor = role === "advisor";
  const isCoordinator = role === "coordinator";
  const canViewRequests = isAdvisor || isCoordinator;
  const requests = useStaffSlotChangeRequests(canViewRequests);

  if (account.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        Checking your access…
      </p>
    );
  }
  if (account.isError) {
    return (
      <div className={`${glassPanel} p-6`}>
        <p role="alert" className="text-sm text-ink">
          Could not check your account access.
        </p>
        <button type="button" onClick={() => account.refetch()} className={`${glassButton} mt-4`}>
          Retry
        </button>
      </div>
    );
  }
  if (!canViewRequests) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <header className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Advising-student slot-change requests</h1>
          <p className="mt-2 text-sm text-muted">
            {isAdvisor
              ? "Requests from advising students assigned to you."
              : "Requests submitted by advising students across the system."}
          </p>
        </div>
        <Link to="/roster" className={glassButton}>
          Students
        </Link>
      </header>

      <QueryState
        pending={requests.isPending}
        error={requests.isError}
        retry={() => requests.refetch()}
        pendingMessage="Loading slot-change requests…"
        errorMessage={requests.error?.message ?? "Could not load slot-change requests."}
      />

      {requests.data && requests.data.length === 0 && (
        <section className={`${glassPanel} p-6`} aria-live="polite">
          <h2 className="text-sm font-semibold text-ink">No slot-change requests</h2>
          <p className="mt-1 text-sm text-muted">
            {isAdvisor
              ? "There are no slot-change requests from your assigned advising students."
              : "No advising-student slot-change requests have been submitted."}
          </p>
        </section>
      )}

      {requests.data && requests.data.length > 0 && (
        <section className={`${glassPanel} p-5 sm:p-6`} aria-label="Slot-change request list">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Requests</h2>
            <p className="text-xs text-muted" aria-live="polite">
              {requests.data.length} {requests.data.length === 1 ? "request" : "requests"}
            </p>
          </div>
          <div aria-busy={requests.isFetching}>
            {requests.data.map((request) => (
              <SlotChangeRequestRow key={request.id} request={request} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
