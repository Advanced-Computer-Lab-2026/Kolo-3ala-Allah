import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAccount } from "../accounts/session";
import {
  useExtraHoursFinancialRecordSearch,
  type ExtraHoursFinancialRecordFilters,
  type ExtraHoursFinancialRecordSearch,
  type ExtraHoursFinancialRecordSearchCriterion,
} from "../../shared/api/finance";
import { Icon } from "../../shared/ui/Icon";
import { formatInstant, humanize } from "../../shared/ui/labels";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  pageIntro,
  pageTitle,
  primaryButton,
} from "../../shared/ui/styles";
import { downloadFinancialRecordsCsv } from "./extraHoursFinancialRecordsExport";

type FinancialRecordsLocationState = {
  submitted?: ExtraHoursFinancialRecordSearch | null;
  criterion?: ExtraHoursFinancialRecordSearchCriterion;
  value?: string;
  dateFrom?: string;
  dateTo?: string;
  settlementOption?: "" | NonNullable<ExtraHoursFinancialRecordFilters["settlementOption"]>;
  status?: "" | NonNullable<ExtraHoursFinancialRecordFilters["status"]>;
};

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 0,
});

const studentIdPattern = /^\d{2}-\d{4,5}$/;
const objectIdPattern = /^[a-f\d]{24}$/i;
const gatewayReferencePattern = /^(?:sandbox_[a-f\d]{24}|pi_[a-z\d]+|cs_test_[a-z\d]+)$/i;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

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
    help: "Wallet transaction ID or Stripe PaymentIntent reference for a paid request.",
  },
  {
    value: "deferredChargeReference",
    label: "Deferred-charge reference",
    help: "Deferred-charge identifier for a next-installment request.",
  },
];

function compactFilters(filters: {
  dateFrom: string;
  dateTo: string;
  settlementOption: "" | NonNullable<ExtraHoursFinancialRecordFilters["settlementOption"]>;
  status: "" | NonNullable<ExtraHoursFinancialRecordFilters["status"]>;
}): ExtraHoursFinancialRecordFilters {
  return {
    ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
    ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
    ...(filters.settlementOption ? { settlementOption: filters.settlementOption } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };
}

function validateValue(
  criterion: ExtraHoursFinancialRecordSearchCriterion,
  value: string,
  requireValue: boolean,
) {
  if (!value) {
    return requireValue
      ? criterion === "studentId"
        ? "Enter a student ID."
        : criterion === "requestId"
          ? "Enter a request ID."
          : criterion === "transactionReference"
            ? "Enter a transaction reference."
            : "Enter a deferred-charge reference."
      : null;
  }
  if (criterion === "studentId" && !studentIdPattern.test(value)) {
    return "Enter a student ID in the XX-XXXX format.";
  }
  if (
    criterion !== "studentId" &&
    !objectIdPattern.test(value) &&
    !(criterion === "transactionReference" && gatewayReferencePattern.test(value))
  ) {
    return "Enter a valid reference identifier.";
  }
  return null;
}

function validateDates(dateFrom: string, dateTo: string) {
  if (dateFrom && !isoDatePattern.test(dateFrom)) return "Enter the from date as YYYY-MM-DD.";
  if (dateTo && !isoDatePattern.test(dateTo)) return "Enter the to date as YYYY-MM-DD.";
  if (dateFrom && dateTo && dateFrom > dateTo) {
    return "The from date must be on or before the to date.";
  }
  return null;
}

export function ExtraHoursFinancialRecordsPage() {
  const account = useAccount();
  const location = useLocation();
  const restored = (location.state ?? null) as FinancialRecordsLocationState | null;
  const [criterion, setCriterion] = useState<ExtraHoursFinancialRecordSearchCriterion>(
    restored?.criterion ?? "studentId",
  );
  const [value, setValue] = useState(restored?.value ?? "");
  const [dateFrom, setDateFrom] = useState(restored?.dateFrom ?? "");
  const [dateTo, setDateTo] = useState(restored?.dateTo ?? "");
  const [settlementOption, setSettlementOption] = useState<
    "" | NonNullable<ExtraHoursFinancialRecordFilters["settlementOption"]>
  >(restored?.settlementOption ?? "");
  const [status, setStatus] = useState<
    "" | NonNullable<ExtraHoursFinancialRecordFilters["status"]>
  >(restored?.status ?? "");
  const [submitted, setSubmitted] = useState<ExtraHoursFinancialRecordSearch | null>(
    restored?.submitted ?? null,
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const search = useExtraHoursFinancialRecordSearch(submitted);
  const criterionMeta = criterionOptions.find((option) => option.value === criterion)!;
  const canExport = Boolean(
    submitted && search.isSuccess && search.data && search.data.length > 0 && !search.isFetching,
  );

  function detailLinkState(): FinancialRecordsLocationState {
    return {
      submitted,
      criterion,
      value,
      dateFrom,
      dateTo,
      settlementOption,
      status,
    };
  }

  function clearSubmitted() {
    setSubmitted(null);
  }

  function exportSubmittedRecords() {
    if (!canExport || !search.data) return;
    downloadFinancialRecordsCsv(search.data);
  }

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
        className={`${glassPanel} grid gap-4 p-4`}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = value.trim();
          const filters = compactFilters({
            dateFrom,
            dateTo,
            settlementOption,
            status,
          });
          const hasFilters = Object.keys(filters).length > 0;
          const valueError = validateValue(criterion, trimmed, !hasFilters);
          const dateError = validateDates(dateFrom, dateTo);
          if (valueError || dateError) {
            setInputError(valueError ?? dateError);
            setSubmitted(null);
            return;
          }
          if (!trimmed && !hasFilters) {
            setInputError(
              "Provide a search identifier or at least one of date, settlement option or status.",
            );
            setSubmitted(null);
            return;
          }
          setInputError(null);
          setSubmitted({
            ...(trimmed ? { criterion, value: trimmed } : {}),
            ...(hasFilters ? { filters } : {}),
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto] sm:items-end">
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
                clearSubmitted();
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
                clearSubmitted();
              }}
            />
            <p id="financial-record-value-help" className="mt-1.5 text-xs text-muted">
              {criterionMeta.help} Optional when filters are set.
            </p>
          </div>
          <button className={primaryButton} type="submit" disabled={search.isFetching}>
            Search
          </button>
          <button
            className={glassButton}
            type="button"
            onClick={() => {
              setValue("");
              setDateFrom("");
              setDateTo("");
              setSettlementOption("");
              setStatus("");
              setSubmitted(null);
              setInputError(null);
              setCriterion("studentId");
            }}
          >
            Clear
          </button>
        </div>

        <section className="grid gap-3" aria-label="Filter extra-hours financial records">
          <div className={filterGrid}>
            <div className="min-w-0">
              <label className={detailLabel} htmlFor="financial-record-date-from">
                From date
              </label>
              <input
                id="financial-record-date-from"
                type="date"
                className={fieldInput}
                value={dateFrom}
                onChange={(event) => {
                  setDateFrom(event.target.value);
                  clearSubmitted();
                }}
              />
            </div>
            <div className="min-w-0">
              <label className={detailLabel} htmlFor="financial-record-date-to">
                To date
              </label>
              <input
                id="financial-record-date-to"
                type="date"
                className={fieldInput}
                value={dateTo}
                onChange={(event) => {
                  setDateTo(event.target.value);
                  clearSubmitted();
                }}
              />
            </div>
            <div className="min-w-0">
              <label className={detailLabel} htmlFor="financial-record-settlement-option">
                Settlement option
              </label>
              <select
                id="financial-record-settlement-option"
                className={fieldInput}
                value={settlementOption}
                onChange={(event) => {
                  setSettlementOption(
                    event.target.value as
                      | ""
                      | NonNullable<ExtraHoursFinancialRecordFilters["settlementOption"]>,
                  );
                  clearSubmitted();
                }}
              >
                <option value="">All settlement options</option>
                <option value="pay-now">Pay now with wallet</option>
                <option value="next-installment">Add to next installment</option>
              </select>
            </div>
            <div className="min-w-0">
              <label className={detailLabel} htmlFor="financial-record-status">
                Status
              </label>
              <select
                id="financial-record-status"
                className={fieldInput}
                value={status}
                onChange={(event) => {
                  setStatus(
                    event.target.value as
                      | ""
                      | NonNullable<ExtraHoursFinancialRecordFilters["status"]>,
                  );
                  clearSubmitted();
                }}
              >
                <option value="">All statuses</option>
                <option value="outstanding">Outstanding</option>
                <option value="settled">Settled</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-muted">
            Date filters use the financial record&apos;s recorded time in Africa/Cairo calendar
            days. Status is the settlement status of the payment or deferred charge.
          </p>
          <div>
            <button
              className={glassButton}
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setSettlementOption("");
                setStatus("");
                clearSubmitted();
              }}
            >
              Clear filters
            </button>
          </div>
        </section>

        {inputError && (
          <p id="financial-record-value-error" className="text-sm text-red-800" role="alert">
            {inputError}
          </p>
        )}
      </form>

      <section className="mt-6" aria-labelledby="financial-record-results">
        <h2 id="financial-record-results" className="sr-only">
          Search results
        </h2>
        {!submitted && (
          <p className="text-sm text-muted">
            Search by one identifier and/or filter by date, settlement option and status.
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
            No extra-hours financial records matched that search.
          </p>
        )}
        {submitted && search.isSuccess && search.data.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted" aria-live="polite">
                {search.data.length} matching record{search.data.length === 1 ? "" : "s"}
              </p>
              <button
                className={glassButton}
                type="button"
                disabled={!canExport}
                onClick={exportSubmittedRecords}
              >
                <Icon name="download" />
                Export records
              </button>
            </div>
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
                      <dt className="text-xs font-medium text-muted">Payment method</dt>
                      <dd className="mt-1 text-ink">
                        {record.paymentMethod ? humanize(record.paymentMethod) : "—"}
                      </dd>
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
                  <div>
                    <Link
                      className={glassButton}
                      to={`/extra-hours/financial-records/${record.requestId}`}
                      state={detailLinkState()}
                    >
                      View details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
