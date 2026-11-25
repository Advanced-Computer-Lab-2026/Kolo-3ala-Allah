import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import {
  useDecideExtraHoursRequest,
  useExtraHoursRequestingAdvisors,
  useExtraHoursSearch,
  type ExtraHoursSearchFilters,
} from "../../shared/api/finance";
import { Icon } from "../../shared/ui/Icon";
import { formatInstant, humanize } from "../../shared/ui/labels";
import { ExtraHoursRequestHistory, ExtraHoursStatus } from "./ExtraHoursRequestHistory";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  iconLift,
  inputIcon,
  pageIntro,
  pageTitle,
  primaryButton,
  spinner,
} from "../../shared/ui/styles";

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 0,
});
const studentIdPattern = /^\d{2}-\d{4,5}$/;

export function ExtraHoursSearchPage() {
  const account = useAccount();
  const [studentId, setStudentId] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [advisorId, setAdvisorId] = useState("");
  const [decision, setDecision] = useState<"" | NonNullable<ExtraHoursSearchFilters["decision"]>>(
    "",
  );
  const [settlementOption, setSettlementOption] = useState<
    "" | NonNullable<ExtraHoursSearchFilters["settlementOption"]>
  >("");
  const [settlementStatus, setSettlementStatus] = useState<
    "" | NonNullable<ExtraHoursSearchFilters["settlementStatus"]>
  >("");
  const filters = useMemo<ExtraHoursSearchFilters>(
    () => ({
      ...(advisorId ? { advisorId } : {}),
      ...(decision ? { decision } : {}),
      ...(settlementOption ? { settlementOption } : {}),
      ...(settlementStatus ? { settlementStatus } : {}),
    }),
    [advisorId, decision, settlementOption, settlementStatus],
  );
  const filtersActive = Object.keys(filters).length > 0;
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteErrors, setNoteErrors] = useState<Record<string, string>>({});
  const advisors = useExtraHoursRequestingAdvisors(submitted);
  const search = useExtraHoursSearch(submitted, filters);
  const decisionMutation = useDecideExtraHoursRequest(submitted);
  function saveDecision(requestId: string, action: "approved" | "rejected") {
    const note = (notes[requestId] ?? "").trim();
    if (!note || note.length > 500) {
      setNoteErrors((current) => ({
        ...current,
        [requestId]: note
          ? "Enter a response note of at most 500 characters."
          : "Enter a response note.",
      }));
      return;
    }
    setNoteErrors((current) => ({ ...current, [requestId]: "" }));
    decisionMutation.mutate({ id: requestId, decision: action, responseNote: note });
  }

  useEffect(() => {
    if (!advisorId || !advisors.data) return;
    if (!advisors.data.some((advisor) => advisor.id === advisorId)) setAdvisorId("");
  }, [advisorId, advisors.data]);

  if (account.data && account.data.role !== "coordinator") return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className={pageIntro}>
        <h1 className={pageTitle}>Extra hours</h1>
      </div>
      <form
        className={`${glassPanel} grid gap-3 p-4 sm:grid-cols-[minmax(0,18rem)_auto_auto] sm:items-end`}
        onSubmit={(event) => {
          event.preventDefault();
          const value = studentId.trim();
          if (!value) {
            setInputError(null);
            setSubmitted(null);
            return;
          }
          if (!studentIdPattern.test(value)) {
            setInputError("Enter a student ID in the XX-XXXX format.");
            return;
          }
          setInputError(null);
          setSubmitted(value);
        }}
      >
        <div className="min-w-0">
          <label className={detailLabel} htmlFor="extra-hours-student-id">
            Student ID
          </label>
          <div className="group relative flex items-center">
            <Icon name="search" className={`${inputIcon} size-4`} />
            <input
              id="extra-hours-student-id"
              className={`${fieldInput} pl-9`}
              value={studentId}
              inputMode="text"
              autoComplete="off"
              aria-invalid={inputError ? true : undefined}
              aria-describedby={inputError ? "extra-hours-student-id-error" : undefined}
              onChange={(event) => setStudentId(event.target.value)}
            />
          </div>
        </div>
        <button className={primaryButton} type="submit" disabled={search.isFetching}>
          {search.isFetching ? (
            <>
              <span aria-hidden="true" className={spinner} />
              Searching…
            </>
          ) : (
            "Search"
          )}
        </button>
        <button
          className={glassButton}
          type="button"
          onClick={() => {
            setStudentId("");
            setSubmitted(null);
            setInputError(null);
          }}
        >
          Clear
        </button>
        {inputError ? (
          <p
            id="extra-hours-student-id-error"
            className="text-sm text-red-800 motion-safe:animate-rise sm:col-span-3"
            role="alert"
          >
            {inputError}
          </p>
        ) : null}
      </form>

      <section
        className={`${glassPanel} mt-4 grid gap-3 p-4`}
        aria-label="Filter extra-hours requests"
      >
        <div className={filterGrid}>
          <div className="min-w-0">
            <label className={detailLabel} htmlFor="extra-hours-advisor">
              Requesting Advisor
            </label>
            <select
              id="extra-hours-advisor"
              className={fieldInput}
              value={advisorId}
              onChange={(event) => setAdvisorId(event.target.value)}
            >
              <option value="">All Advisors</option>
              {advisors.data?.map((advisor) => (
                <option key={advisor.id} value={advisor.id}>
                  {advisor.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label className={detailLabel} htmlFor="extra-hours-decision">
              Coordinator decision
            </label>
            <select
              id="extra-hours-decision"
              className={fieldInput}
              value={decision}
              onChange={(event) =>
                setDecision(
                  event.target.value as "" | NonNullable<ExtraHoursSearchFilters["decision"]>,
                )
              }
            >
              <option value="">All decisions</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div className="min-w-0">
            <label className={detailLabel} htmlFor="extra-hours-settlement-option">
              Settlement option
            </label>
            <select
              id="extra-hours-settlement-option"
              className={fieldInput}
              value={settlementOption}
              onChange={(event) =>
                setSettlementOption(
                  event.target.value as
                    | ""
                    | NonNullable<ExtraHoursSearchFilters["settlementOption"]>,
                )
              }
            >
              <option value="">All settlement options</option>
              <option value="pay-now">Pay now with wallet</option>
              <option value="next-installment">Add to next installment</option>
            </select>
          </div>
          <div className="min-w-0">
            <label className={detailLabel} htmlFor="extra-hours-settlement-status">
              Settlement status
            </label>
            <select
              id="extra-hours-settlement-status"
              className={fieldInput}
              value={settlementStatus}
              onChange={(event) =>
                setSettlementStatus(
                  event.target.value as
                    | ""
                    | NonNullable<ExtraHoursSearchFilters["settlementStatus"]>,
                )
              }
            >
              <option value="">All settlement statuses</option>
              <option value="outstanding">Outstanding</option>
              <option value="settled">Settled</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        <div>
          <button
            className={glassButton}
            type="button"
            onClick={() => {
              setAdvisorId("");
              setDecision("");
              setSettlementOption("");
              setSettlementStatus("");
            }}
          >
            Clear filters
          </button>
        </div>
      </section>

      <div className="mt-4" aria-live="polite">
        {search.isFetching ? (
          <p className="text-sm text-muted" role="status">
            {submitted || filtersActive
              ? "Searching extra-hours requests…"
              : "Loading extra-hours requests…"}
          </p>
        ) : null}
        {!search.isFetching && search.isError ? (
          <p className="text-sm text-red-800" role="alert">
            {search.error instanceof Error
              ? search.error.message
              : "Could not load extra-hours requests."}
          </p>
        ) : null}
        {!search.isFetching && !search.isError && search.data?.length === 0 ? (
          <p className="text-sm text-muted" role="status">
            {filtersActive
              ? "No extra-hours requests match these filters."
              : submitted
                ? "No extra-hours requests found for this student ID."
                : "No extra-hours requests."}
          </p>
        ) : null}
        {!search.isFetching && !search.isError && search.data && search.data.length > 0 ? (
          <ul className="grid gap-3">
            {search.data.map((request) => (
              <li key={request.id} className={`${glassPanel} grid gap-3 p-4`}>
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink">{request.student.fullName}</h2>
                  <ExtraHoursStatus status={request.requestHistory.status} />
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-muted">Student ID</dt>
                    <dd className="text-ink">{request.student.studentId}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Requesting Advisor</dt>
                    <dd className="text-ink">{request.advisor?.fullName ?? "Not recorded"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Coordinator decision</dt>
                    <dd className="text-ink">{humanize(request.decision)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Settlement option</dt>
                    <dd className="text-ink">
                      {request.settlementOption === "pay-now"
                        ? "Pay now"
                        : request.settlementOption === "next-installment"
                          ? "Add to next installment"
                          : "Not selected"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Settlement status</dt>
                    <dd className="text-ink">
                      {request.settlementStatus
                        ? humanize(request.settlementStatus)
                        : request.status === "awaiting-payment-choice"
                          ? "Awaiting payment choice"
                          : request.status === "pending"
                            ? "Not settled"
                            : "Not recorded"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Requested hours</dt>
                    <dd className="text-ink">{request.requestedHours}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Total cost</dt>
                    <dd className="text-ink">{money.format(request.totalCost)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Submitted</dt>
                    <dd className="text-ink">{formatInstant(request.submittedAt)}</dd>
                  </div>
                </dl>
                <section aria-label={`Eligibility checks for ${request.student.fullName}`}>
                  <h3 className="text-sm font-semibold text-ink">Eligibility checks</h3>
                  {request.eligibility.recorded ? null : (
                    <p className="mt-1 text-sm text-muted">
                      Submission-time academic eligibility evidence was not fully recorded for this
                      historical request. Unavailable checks are marked Not recorded.
                    </p>
                  )}
                  <dl className="mt-1 grid gap-2 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-muted">Academic standing</dt>
                      <dd className="text-ink">
                        {request.eligibility.academicStanding
                          ? humanize(request.eligibility.academicStanding)
                          : "Not recorded"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Current registered load</dt>
                      <dd className="text-ink">
                        {request.eligibility.currentCreditHours ?? "Not recorded"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Standard load allowance</dt>
                      <dd className="text-ink">
                        {request.eligibility.recorded
                          ? (request.eligibility.standardAllowance ?? "Not defined")
                          : (request.eligibility.standardAllowance ?? "Not recorded")}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Graduating within one year</dt>
                      <dd className="text-ink">
                        {request.eligibility.graduatingWithinOneYear == null
                          ? "Not recorded"
                          : request.eligibility.graduatingWithinOneYear
                            ? "Yes"
                            : "No"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Extra-hours allowance</dt>
                      <dd className="text-ink">
                        {request.eligibility.recorded
                          ? (request.eligibility.allowedExtraHours ?? "Not defined")
                          : (request.eligibility.allowedExtraHours ?? "Not recorded")}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Requested extra hours</dt>
                      <dd className="text-ink">
                        {request.eligibility.requestedHours ?? "Not recorded"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Resulting load</dt>
                      <dd className="text-ink">
                        {request.eligibility.resultingTotalHours ?? "Not recorded"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Maximum permitted load</dt>
                      <dd className="text-ink">
                        {request.eligibility.maximumTotalHours ?? "Not recorded"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">34-hour absolute maximum</dt>
                      <dd className="text-ink">
                        {request.eligibility.withinAbsoluteMaximum == null ||
                        request.eligibility.absoluteMaximumHours == null
                          ? "Not recorded"
                          : request.eligibility.withinAbsoluteMaximum
                            ? `Within ${request.eligibility.absoluteMaximumHours}`
                            : `Exceeds ${request.eligibility.absoluteMaximumHours}`}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">Eligibility result</dt>
                      <dd className="text-ink">
                        {request.eligibility.eligible == null
                          ? "Not recorded"
                          : request.eligibility.eligible
                            ? "Eligible"
                            : "Not eligible"}
                      </dd>
                    </div>
                  </dl>
                </section>
                <section aria-label={`Itemized cost for ${request.student.fullName}`}>
                  <h3 className="text-sm font-semibold text-ink">Itemized cost</h3>
                  <ul className="mt-1 grid gap-1 text-sm text-ink">
                    {request.courses.map((course) => (
                      <li key={course.courseCode} className="min-w-0">
                        {course.courseCode} · {course.courseName} · {course.creditHours} hours
                        {course.classification
                          ? ` · ${humanize(course.classification)}`
                          : ""} ·{" "}
                        {money.format(course.pricePerHour)} / hour · {money.format(course.subtotal)}
                      </li>
                    ))}
                  </ul>
                </section>
                <ExtraHoursRequestHistory history={request.requestHistory} />
                {request.status === "pending" ? (
                  <div className="grid gap-3">
                    <div className="min-w-0">
                      <label className={detailLabel} htmlFor={`extra-hours-note-${request.id}`}>
                        Response note
                      </label>
                      <textarea
                        id={`extra-hours-note-${request.id}`}
                        className={fieldInput}
                        rows={3}
                        maxLength={500}
                        value={notes[request.id] ?? ""}
                        aria-invalid={noteErrors[request.id] ? true : undefined}
                        onChange={(event) =>
                          setNotes((current) => ({ ...current, [request.id]: event.target.value }))
                        }
                      />
                    </div>
                    {noteErrors[request.id] ? (
                      <p className="text-sm text-red-800" role="alert">
                        {noteErrors[request.id]}
                      </p>
                    ) : null}
                    {decisionMutation.isError && decisionMutation.variables?.id === request.id ? (
                      <p className="text-sm text-red-800" role="alert">
                        {decisionMutation.error instanceof Error
                          ? decisionMutation.error.message
                          : "Could not save the extra-hours decision."}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={primaryButton}
                        type="button"
                        disabled={decisionMutation.isPending}
                        onClick={() => saveDecision(request.id, "approved")}
                      >
                        <Icon name="check" className={iconLift} />
                        Approve
                      </button>
                      <button
                        className={glassButton}
                        type="button"
                        disabled={decisionMutation.isPending}
                        onClick={() => saveDecision(request.id, "rejected")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
