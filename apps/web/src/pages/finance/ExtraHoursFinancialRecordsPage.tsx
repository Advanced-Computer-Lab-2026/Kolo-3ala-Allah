import { useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import {
  useExtraHoursFinancialRecordSearch,
  type ExtraHoursFinancialRecordSearchCriterion,
} from "../../shared/api/finance";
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
const objectIdPattern = /^[a-f\d]{24}$/i;

const criterionOptions: Array<{
  value: ExtraHoursFinancialRecordSearchCriterion;
  label: string;
  help: string;
}> = [
  { value: "studentId", label: "Student ID", help: "GUC student ID in XX-XXXX format." },
  { value: "requestId", label: "Request ID", help: "Extra-hours request identifier." },
  {
    value: "transactionReference",
    label: "Transaction reference",
    help: "Wallet payment transaction identifier for a paid request.",
  },
  {
    value: "deferredChargeReference",
    label: "Deferred-charge reference",
    help: "Deferred-charge identifier for a next-installment request.",
  },
];

function validateValue(criterion: ExtraHoursFinancialRecordSearchCriterion, value: string) {
  if (!value) {
    return criterion === "studentId"
      ? "Enter a student ID."
      : criterion === "requestId"
        ? "Enter a request ID."
        : criterion === "transactionReference"
          ? "Enter a transaction reference."
          : "Enter a deferred-charge reference.";
  }
  if (criterion === "studentId" && !studentIdPattern.test(value)) {
    return "Enter a student ID in the XX-XXXX format.";
  }
  if (criterion !== "studentId" && !objectIdPattern.test(value)) {
    return "Enter a valid reference identifier.";
  }
  return null;
}

export function ExtraHoursFinancialRecordsPage() {
  const account = useAccount();
  const [criterion, setCriterion] = useState<ExtraHoursFinancialRecordSearchCriterion>("studentId");
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState<{
    criterion: ExtraHoursFinancialRecordSearchCriterion;
    value: string;
  } | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const search = useExtraHoursFinancialRecordSearch(submitted);
  const criterionMeta = criterionOptions.find((option) => option.value === criterion)!;

  if (
    account.data &&
    account.data.role !== "coordinator" &&
    account.data.role !== "administrator"
  ) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className={pageIntro}>
        <h1 className={pageTitle}>Extra-hours financial records</h1>
      </div>

      <form
        className={`${glassPanel} grid gap-3 p-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto] sm:items-end`}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = value.trim();
          const error = validateValue(criterion, trimmed);
          if (error) {
            setInputError(error);
            setSubmitted(null);
            return;
          }
          setInputError(null);
          setSubmitted({ criterion, value: trimmed });
        }}
      >
        <div className="min-w-0">
          <label className={detailLabel} htmlFor="financial-record-criterion">
            Search by
          </label>
          <select
            id="financial-record-criterion"
            className={fieldInput}
            value={criterion}
            onChange={(event) => {
              setCriterion(event.target.value as ExtraHoursFinancialRecordSearchCriterion);
              setInputError(null);
              setSubmitted(null);
            }}
          >
            {criterionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label className={detailLabel} htmlFor="financial-record-value">
            {criterionMeta.label}
          </label>
          <input
            id="financial-record-value"
            className={fieldInput}
            value={value}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={inputError ? true : undefined}
            aria-describedby={
              inputError ? "financial-record-value-error" : "financial-record-value-help"
            }
            onChange={(event) => {
              setValue(event.target.value);
              setSubmitted(null);
            }}
          />
          <p id="financial-record-value-help" className="mt-1.5 text-xs text-muted">
            {criterionMeta.help}
          </p>
          {inputError && (
            <p
              id="financial-record-value-error"
              className="mt-1.5 text-sm text-red-800"
              role="alert"
            >
              {inputError}
            </p>
          )}
        </div>
        <button className={primaryButton} type="submit" disabled={search.isFetching}>
          Search
        </button>
        <button
          className={glassButton}
          type="button"
          onClick={() => {
            setValue("");
            setSubmitted(null);
            setInputError(null);
            setCriterion("studentId");
          }}
        >
          Clear
        </button>
      </form>

      <section className="mt-6" aria-labelledby="financial-record-results">
        <h2 id="financial-record-results" className="sr-only">
          Search results
        </h2>
        {!submitted && (
          <p className="text-sm text-muted">
            Choose one identifier and search for paid or deferred extra-hours financial records.
          </p>
        )}
        {submitted && search.isPending && (
          <p className="text-sm text-muted" role="status">
            Searching extra-hours financial records…
          </p>
        )}
        {submitted && search.isError && (
          <div className={`${glassPanel} p-4`} role="alert">
            <p className="text-sm text-red-800">
              {search.error instanceof Error
                ? search.error.message
                : "Could not search extra-hours financial records."}
            </p>
            <button
              className={`${glassButton} mt-3`}
              type="button"
              onClick={() => void search.refetch()}
            >
              Try again
            </button>
          </div>
        )}
        {submitted && search.isSuccess && search.data.length === 0 && (
          <p className={`${glassPanel} p-4 text-sm text-muted`}>
            No extra-hours financial records matched that {criterionMeta.label.toLowerCase()}.
          </p>
        )}
        {submitted && search.isSuccess && search.data.length > 0 && (
          <ul className="space-y-3" aria-label="Matching extra-hours financial records">
            {search.data.map((record) => (
              <li key={record.requestId} className={`${glassPanel} space-y-3 p-4`}>
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-ink">
                      {record.student.fullName} · {record.student.studentId}
                    </h3>
                    <p className="mt-1 text-sm text-muted">Request {record.requestId}</p>
                  </div>
                  <p className="font-semibold tabular-nums text-ink">
                    {money.format(record.amount)}
                  </p>
                </div>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Status</dt>
                    <dd className="mt-1 text-ink">{humanize(record.status)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Settlement option</dt>
                    <dd className="mt-1 text-ink">{humanize(record.settlementOption)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Settlement status</dt>
                    <dd className="mt-1 text-ink">
                      {record.settlementStatus ? humanize(record.settlementStatus) : "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Transaction reference</dt>
                    <dd className="mt-1 break-all text-ink">
                      {record.transactionReference ?? "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Deferred-charge reference</dt>
                    <dd className="mt-1 break-all text-ink">
                      {record.deferredChargeReference ?? "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Recorded</dt>
                    <dd className="mt-1 text-ink">{formatInstant(record.recordedAt)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
