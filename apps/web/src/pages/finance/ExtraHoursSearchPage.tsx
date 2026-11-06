import { useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { useExtraHoursSearch } from "../../shared/api/finance";
import { formatInstant, humanize } from "../../shared/ui/labels";
import {
  detailLabel,
  fieldInput,
  glassButton,
  glassPanel,
  pageIntro,
  pageTitle,
  primaryButton,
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
  const search = useExtraHoursSearch(submitted);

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
            setInputError("Enter a student ID.");
            setSubmitted(null);
            return;
          }
          if (!studentIdPattern.test(value)) {
            setInputError("Enter a student ID in the XX-XXXX format.");
            setSubmitted(null);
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
          <input
            id="extra-hours-student-id"
            className={fieldInput}
            value={studentId}
            inputMode="text"
            autoComplete="off"
            aria-invalid={inputError ? true : undefined}
            aria-describedby={inputError ? "extra-hours-student-id-error" : undefined}
            onChange={(event) => setStudentId(event.target.value)}
          />
        </div>
        <button className={primaryButton} type="submit" disabled={search.isFetching}>
          {search.isFetching ? "Searching…" : "Search"}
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
            className="text-sm text-red-800 sm:col-span-3"
            role="alert"
          >
            {inputError}
          </p>
        ) : null}
      </form>

      <div className="mt-4" aria-live="polite">
        {search.isFetching ? (
          <p className="text-sm text-muted" role="status">
            Searching extra-hours requests…
          </p>
        ) : null}
        {!search.isFetching && search.isError ? (
          <p className="text-sm text-red-800" role="alert">
            {search.error instanceof Error
              ? search.error.message
              : "Could not search extra-hours requests."}
          </p>
        ) : null}
        {!search.isFetching && !search.isError && search.data?.length === 0 ? (
          <p className="text-sm text-muted" role="status">
            No extra-hours requests found for this student ID.
          </p>
        ) : null}
        {!search.isFetching && !search.isError && search.data && search.data.length > 0 ? (
          <ul className="grid gap-3">
            {search.data.map((request) => (
              <li key={request.id} className={`${glassPanel} grid gap-3 p-4`}>
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink">{request.student.fullName}</h2>
                  <p className="text-sm text-ink">{humanize(request.status)}</p>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-muted">Student ID</dt>
                    <dd className="text-ink">{request.student.studentId}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted">Advisor</dt>
                    <dd className="text-ink">{request.advisor?.fullName ?? "Not recorded"}</dd>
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
                <ul className="grid gap-1 text-sm text-ink">
                  {request.courses.map((course) => (
                    <li key={course.courseCode} className="min-w-0">
                      {course.courseCode} · {course.courseName} · {course.creditHours} hours
                      {course.classification ? ` · ${humanize(course.classification)}` : ""} ·{" "}
                      {money.format(course.subtotal)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
