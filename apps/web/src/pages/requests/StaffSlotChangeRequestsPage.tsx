import { StaffSlotChangeReviewDialog } from "./components/StaffSlotChangeReviewDialog";
import { SlotChangeComparison } from "./components/SlotChangeComparison";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { QueryState } from "../../shared/ui/QueryState";
import { Dialog, DialogClose } from "../../shared/ui/Dialog";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  pageIntro,
  pageTitle,
} from "../../shared/ui/styles";
import { formatInstant, humanize } from "../../shared/ui/labels";
import { calendarDays } from "../schedules/calendar";
import {
  useStaffAdvisorOptions,
  useStaffCourseOptions,
  useStaffSlotChangeRequestDetails,
  useStaffSlotChangeRequests,
  type StaffSlotChangeRequest,
  type StaffSlotChangeRequestFilters,
} from "./queries";

const statusStyles: Record<StaffSlotChangeRequest["status"], string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-800",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-rose-200 bg-rose-50 text-rose-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-700",
};

function SlotChangeRequestRow({
  request,
  onSelect,
  onReview,
}: {
  request: StaffSlotChangeRequest;
  onSelect: (requestId: string) => void;
  onReview: (requestId: string) => void;
}) {
  const dayName =
    calendarDays.find((day) => day.day === request.currentSlot.day)?.name ?? "Day unavailable";

  return (
    <article className="relative border-t border-line py-5 first:border-t-0 first:pt-0">
      <button
        type="button"
        className="absolute inset-0 z-10 cursor-pointer rounded-md bg-transparent transition-colors duration-150 hover:bg-wash/20 active:bg-wash/40 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`Open request from ${request.student.fullName}, ${request.course.code}, ${request.status}`}
        onClick={() => onSelect(request.id)}
      />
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
      <button
        type="button"
        className={`${glassButton} relative z-20 mt-4`}
        onClick={() => onReview(request.id)}
        aria-label={`Review request from ${request.student.fullName}, ${request.course.code}`}
      >
        Review request
      </button>
    </article>
  );
}

export function StaffSlotChangeRequestsPage() {
  const account = useAccount();
  const role = account.data?.role;
  const isAdvisor = role === "advisor";
  const isCoordinator = role === "coordinator";
  const canViewRequests = isAdvisor || isCoordinator;
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StaffSlotChangeRequestFilters["status"] | "">("");
  const [advisor, setAdvisor] = useState("");
  const [course, setCourse] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [reviewRequestId, setReviewRequestId] = useState<string | null>(null);
  const courses = useStaffCourseOptions(canViewRequests);
  const advisors = useStaffAdvisorOptions(isCoordinator);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchText.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchText]);

  const filters: StaffSlotChangeRequestFilters = {
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(isCoordinator && advisor ? { advisor } : {}),
    ...(course ? { course } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };
  const hasActiveFilters = Object.keys(filters).length > 0;
  const requests = useStaffSlotChangeRequests(canViewRequests, filters);
  const requestDetails = useStaffSlotChangeRequestDetails(selectedRequestId, canViewRequests);

  function clearFilters() {
    setSearchText("");
    setSearch("");
    setStatus("");
    setAdvisor("");
    setCourse("");
    setStartDate("");
    setEndDate("");
  }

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

      <section
        className={`${glassPanel} space-y-4 p-5 sm:p-6`}
        aria-label="Search and filter requests"
      >
        <div className={filterGrid}>
          <div>
            <label className={detailLabel} htmlFor="request-search">
              Search student ID, student name, or course code
            </label>
            <input
              id="request-search"
              className={fieldInput}
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="e.g. 64-12345, Omar, CSEN"
            />
          </div>
          <div>
            <label className={detailLabel} htmlFor="request-status">
              Request status
            </label>
            <select
              id="request-status"
              className={fieldInput}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as StaffSlotChangeRequestFilters["status"] | "")
              }
            >
              <option value="">All statuses</option>
              <option value="Pending">Pending requests</option>
              <option value="Approved">Approved requests</option>
              <option value="Rejected">Rejected requests</option>
              <option value="Withdrawn">Withdrawn requests</option>
            </select>
          </div>
          {isCoordinator && (
            <div>
              <label className={detailLabel} htmlFor="request-advisor">
                Advisor
              </label>
              <select
                id="request-advisor"
                className={fieldInput}
                value={advisor}
                onChange={(event) => setAdvisor(event.target.value)}
                disabled={advisors.isPending || advisors.isError}
              >
                <option value="">
                  {advisors.isPending ? "Loading Advisors…" : "All Advisors"}
                </option>
                {advisors.data?.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.fullName}
                  </option>
                ))}
              </select>
              {advisors.isError && (
                <div className="mt-2 space-y-2" role="alert">
                  <p className="text-xs text-rose-700">{advisors.error.message}</p>
                  <button
                    type="button"
                    className={glassButton}
                    onClick={() => void advisors.refetch()}
                  >
                    Retry loading Advisors
                  </button>
                </div>
              )}
            </div>
          )}
          <div>
            <label className={detailLabel} htmlFor="request-course">
              Course
            </label>
            <select
              id="request-course"
              className={fieldInput}
              value={course}
              onChange={(event) => setCourse(event.target.value)}
              disabled={courses.isPending || courses.isError}
            >
              <option value="">{courses.isPending ? "Loading courses…" : "All courses"}</option>
              {courses.data?.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.code} · {option.name}
                </option>
              ))}
            </select>
            {courses.isError && (
              <div className="mt-2 space-y-2" role="alert">
                <p className="text-xs text-rose-700">{courses.error.message}</p>
                <button
                  type="button"
                  className={glassButton}
                  onClick={() => void courses.refetch()}
                >
                  Retry loading courses
                </button>
              </div>
            )}
          </div>
          <div>
            <label className={detailLabel} htmlFor="request-start-date">
              Submitted from
            </label>
            <input
              id="request-start-date"
              className={fieldInput}
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
          <div>
            <label className={detailLabel} htmlFor="request-end-date">
              Submitted through
            </label>
            <input
              id="request-end-date"
              className={fieldInput}
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted" aria-live="polite">
            Search applies to student ID, student name, and course code.
          </p>
          <button type="button" className={glassButton} onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      </section>

      <QueryState
        pending={requests.isPending}
        error={requests.isError}
        retry={() => requests.refetch()}
        pendingMessage="Loading slot-change requests…"
        errorMessage={requests.error?.message ?? "Could not load slot-change requests."}
      />

      {requests.data && requests.data.length === 0 && (
        <section className={`${glassPanel} p-6`} aria-live="polite">
          <h2 className="text-sm font-semibold text-ink">
            {hasActiveFilters ? "No matching requests" : "No slot-change requests"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {hasActiveFilters
              ? "No requests match these search and filter options. Clear filters to view the full list."
              : isAdvisor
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
              <SlotChangeRequestRow
                key={request.id}
                request={request}
                onSelect={setSelectedRequestId}
                onReview={setReviewRequestId}
              />
            ))}
          </div>
        </section>
      )}

      {selectedRequestId && (
        <Dialog
          labelledBy="staff-slot-change-detail-title"
          onClose={() => setSelectedRequestId(null)}
          className="max-w-3xl"
        >
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-secondary">Slot-change request</p>
              <h2
                id="staff-slot-change-detail-title"
                tabIndex={-1}
                className="mt-1 text-xl font-semibold text-ink"
              >
                Request details
              </h2>
            </div>
            <DialogClose className={glassButton} data-dialog-initial-focus>
              Close
            </DialogClose>
          </header>

          <QueryState
            pending={requestDetails.isPending}
            error={requestDetails.isError}
            retry={() => requestDetails.refetch()}
            variant="compact"
            pendingMessage="Loading request details…"
            errorMessage={requestDetails.error?.message ?? "Could not load request details."}
          />

          {requestDetails.data && (
            <div className="mt-6 space-y-6">
              <section aria-labelledby="detail-student-title">
                <h3 id="detail-student-title" className="text-sm font-semibold text-ink">
                  Student
                </h3>
                <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-muted">Name</dt>
                    <dd className="mt-1 break-words text-sm font-semibold text-ink">
                      {requestDetails.data.student.fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Student ID</dt>
                    <dd className="mt-1 text-sm text-ink">
                      {requestDetails.data.student.studentId ?? "Not available"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="detail-request-title" className="border-t border-line pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 id="detail-request-title" className="text-sm font-semibold text-ink">
                      Request
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      Submitted {formatInstant(requestDetails.data.submittedAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-3 py-1 text-xs font-semibold ${statusStyles[requestDetails.data.status]}`}
                  >
                    {requestDetails.data.status}
                  </span>
                </div>

                <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-muted">Course</dt>
                    <dd className="mt-1 break-words text-sm font-semibold text-ink">
                      {requestDetails.data.course.code} · {requestDetails.data.course.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Component</dt>
                    <dd className="mt-1 text-sm text-ink">
                      {humanize(requestDetails.data.componentType)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Course type and credits</dt>
                    <dd className="mt-1 text-sm text-ink">
                      {humanize(requestDetails.data.course.courseType)} ·{" "}
                      {requestDetails.data.course.creditHours ?? "—"} credits
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted">Faculty</dt>
                    <dd className="mt-1 break-words text-sm text-ink">
                      {requestDetails.data.course.faculty}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-muted">
                      Requested slot (at submission)
                    </dt>
                    <dd className="mt-1 break-words text-sm text-ink">
                      {calendarDays.find((day) => day.day === requestDetails.data.currentSlot.day)
                        ?.name ?? "Day unavailable"}
                      , {requestDetails.data.currentSlot.startTime}–
                      {requestDetails.data.currentSlot.endTime} · Group{" "}
                      {requestDetails.data.currentSlot.groupNumber} ·{" "}
                      {requestDetails.data.currentSlot.room}
                    </dd>
                    <p className="mt-1 text-xs text-muted">
                      Session {requestDetails.data.currentSlot.sessionNumber} · Instructor{" "}
                      {requestDetails.data.currentSlot.instructor ?? "Not assigned"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {requestDetails.data.currentSlot.capacity
                        ? `${requestDetails.data.currentSlot.capacity.assignedStudentCount} assigned · ${requestDetails.data.currentSlot.capacity.maximumCapacity} capacity · ${requestDetails.data.currentSlot.capacity.remainingCapacity} remaining`
                        : "Capacity details are unavailable for this slot."}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-muted">Student preference</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">
                      {requestDetails.data.preferenceNote || "No preference note provided."}
                    </dd>
                  </div>
                  {(requestDetails.data.course.prerequisites?.length ?? 0) > 0 && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium text-muted">Prerequisites</dt>
                      <dd className="mt-1 break-words text-sm text-ink">
                        {requestDetails.data.course.prerequisites?.join(", ")}
                      </dd>
                    </div>
                  )}
                  {requestDetails.data.responseNote && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium text-muted">Staff response</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">
                        {requestDetails.data.responseNote}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              <SlotChangeComparison key={selectedRequestId} requestId={selectedRequestId} />

              <section
                className={`${glassPanel} border-dashed bg-surface p-4 sm:p-5`}
                aria-label="Review actions"
              >
                <h3 className="text-sm font-semibold text-ink">Review actions</h3>
                {requestDetails.data.alternatives ? (
                  <button
                    type="button"
                    className={`${glassButton} mt-3`}
                    onClick={() => {
                      setReviewRequestId(selectedRequestId);
                      setSelectedRequestId(null);
                    }}
                  >
                    Review request
                  </button>
                ) : (
                  <p className="mt-1 text-sm text-muted">
                    Approve and reject actions will be available here.
                  </p>
                )}
              </section>
            </div>
          )}
        </Dialog>
      )}
      {reviewRequestId && (
        <StaffSlotChangeReviewDialog
          key={reviewRequestId}
          requestId={reviewRequestId}
          onClose={() => setReviewRequestId(null)}
        />
      )}
    </div>
  );
}
