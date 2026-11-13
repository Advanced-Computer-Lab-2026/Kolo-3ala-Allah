import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { Icon } from "../../shared/ui/Icon";
import { useAccount } from "../accounts/session";
import {
  detailLabel,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  pageTitle,
  pageSubtitle,
} from "../../shared/ui/styles";
import { humanize, formatInstant } from "../../shared/ui/labels";
import {
  useGraduationAdvisorOptions,
  useGraduationPlans,
  type GraduationPlanFilters,
  type GraduationPlanListItem,
} from "./queries";

type PlanStatus = GraduationPlanListItem["status"];

const statusStyles: Record<PlanStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  submitted: "border-amber-200 bg-amber-50 text-amber-800",
  accepted: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-rose-200 bg-rose-50 text-rose-800",
};

export function GraduationPlansPage() {
  const account = useAccount();
  const navigate = useNavigate();
  const role = account.data?.role;
  const isAdvisor = role === "advisor";
  const isCoordinator = role === "coordinator";
  const canView = isAdvisor || isCoordinator;

  // Requirement 111: a Coordinator filters submitted plans by status, Advisor
  // and submission date. An Advisor only needs the status filter for their own.
  const [statusFilter, setStatusFilter] = useState<PlanStatus | "">("");
  const [advisorFilter, setAdvisorFilter] = useState("");
  const [submittedFrom, setSubmittedFrom] = useState("");
  const [submittedTo, setSubmittedTo] = useState("");

  // Requirement 112: a Coordinator searches submitted plans by student ID,
  // Advisor name or GUC email. The term is debounced before it hits the API.
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const advisorOptions = useGraduationAdvisorOptions(isCoordinator);

  const filters: GraduationPlanFilters = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(isCoordinator && advisorFilter ? { advisorUserId: advisorFilter } : {}),
    ...(submittedFrom ? { submittedFrom } : {}),
    ...(submittedTo ? { submittedTo } : {}),
    ...(isCoordinator && debouncedSearch ? { search: debouncedSearch } : {}),
  };
  const hasActiveFilters = Object.keys(filters).length > 0;

  const plans = useGraduationPlans(canView, filters);

  // Requirement 110: an Advisor sees the plans they submitted (and their private
  // drafts); a Coordinator sees every submitted plan from all advisors.
  const statusOptions = isAdvisor
    ? (["draft", "submitted", "accepted", "rejected"] as const)
    : (["submitted", "accepted", "rejected"] as const);

  function clearFilters() {
    setStatusFilter("");
    setAdvisorFilter("");
    setSubmittedFrom("");
    setSubmittedTo("");
    setSearch("");
    setDebouncedSearch("");
  }

  if (!canView) {
    return <Navigate to="/" replace />;
  }

  const visiblePlans = plans.data ?? [];

  return (
    <div className="w-full min-w-0 space-y-4">
      <header className="w-full">
        <h1 className={pageTitle}>Graduation plans</h1>
        <p className={pageSubtitle}>
          {isAdvisor
            ? "The graduation plans you created, including private drafts and their decision status."
            : "Every submitted graduation plan from all advisors and its current status."}
        </p>
      </header>

      <section
        className={`${glassPanel} space-y-4 p-5 sm:p-6`}
        aria-label="Filter graduation plans"
      >
        {isCoordinator && (
          <div className="relative min-w-0 flex items-center">
            <span className="pointer-events-none absolute left-3.5 text-muted">
              <Icon name="search" />
            </span>
            <input
              id="graduation-plan-search"
              type="text"
              className={`${fieldInput} pr-10 pl-11`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Student ID, Advisor name or GUC email"
              aria-label="Search graduation plans by student ID, Advisor name or GUC email"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                }}
                aria-label="Clear search"
                className="absolute right-0 grid size-11 place-items-center rounded-lg text-sm text-muted hover:text-ink"
              >
                ✕
              </button>
            )}
          </div>
        )}

        <div className={filterGrid}>
          <div>
            <label className={detailLabel} htmlFor="graduation-plan-status-filter">
              Status
            </label>
            <select
              id="graduation-plan-status-filter"
              className={fieldInput}
              onChange={(event) => setStatusFilter(event.target.value as PlanStatus | "")}
              value={statusFilter}
            >
              <option value="">All statuses</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {humanize(status)}
                </option>
              ))}
            </select>
          </div>

          {isCoordinator && (
            <>
              <div>
                <label className={detailLabel} htmlFor="graduation-plan-advisor-filter">
                  Advisor
                </label>
                <select
                  id="graduation-plan-advisor-filter"
                  className={fieldInput}
                  value={advisorFilter}
                  disabled={advisorOptions.isPending || advisorOptions.isError}
                  onChange={(event) => setAdvisorFilter(event.target.value)}
                >
                  <option value="">
                    {advisorOptions.isPending ? "Loading Advisors…" : "All Advisors"}
                  </option>
                  {advisorOptions.data?.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={detailLabel} htmlFor="graduation-plan-submitted-from">
                  Submitted from
                </label>
                <input
                  id="graduation-plan-submitted-from"
                  className={fieldInput}
                  type="date"
                  value={submittedFrom}
                  max={submittedTo || undefined}
                  onChange={(event) => setSubmittedFrom(event.target.value)}
                />
              </div>

              <div>
                <label className={detailLabel} htmlFor="graduation-plan-submitted-to">
                  Submitted through
                </label>
                <input
                  id="graduation-plan-submitted-to"
                  className={fieldInput}
                  type="date"
                  value={submittedTo}
                  min={submittedFrom || undefined}
                  onChange={(event) => setSubmittedTo(event.target.value)}
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted" aria-live="polite">
            {plans.data
              ? visiblePlans.length === 1
                ? "1 matching plan"
                : `${visiblePlans.length} matching plans`
              : "Loading graduation plans…"}
          </p>
          {hasActiveFilters && (
            <button type="button" className={glassButton} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </section>

      {plans.isPending && <p className="w-full">Loading graduation plans…</p>}

      {plans.isError && (
        <div role="alert" className="w-full rounded-xl bg-red-50 p-4 text-red-700">
          {plans.error.message}
          <button
            type="button"
            className="ml-3 font-semibold underline"
            onClick={() => plans.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {plans.data && (
        <section className={`${glassPanel} overflow-hidden`}>
          {visiblePlans.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">
              {hasActiveFilters
                ? "No graduation plans match the selected filters."
                : "No graduation plans are available yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-surface text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    {isCoordinator && <th className="px-4 py-3 font-semibold">Advisor</th>}
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Credit hours</th>
                    <th className="px-4 py-3 font-semibold">Terms</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {visiblePlans.map((plan) => (
                    <tr key={plan.id} className="hover:bg-surface">
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/graduation-plan?student=${encodeURIComponent(plan.studentUserId)}`,
                            )
                          }
                          className="rounded font-semibold text-ink hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17675f]"
                          aria-label={`Open graduation plan for ${plan.student.fullName}`}
                        >
                          {plan.student.fullName}
                        </button>
                        <div className="text-xs text-muted">
                          {plan.student.studentId ?? "Student ID not assigned"}
                        </div>
                      </td>

                      {isCoordinator && (
                        <td className="px-4 py-4">
                          {plan.advisorName ?? <span className="text-muted italic">Unknown</span>}
                        </td>
                      )}

                      <td className="px-4 py-4">
                        <span
                          className={`inline-block rounded-md border px-3 py-1 text-xs font-semibold ${statusStyles[plan.status]}`}
                        >
                          {humanize(plan.status)}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-ink">{plan.totalCreditHours}</td>

                      <td className="px-4 py-4 text-ink">
                        {plan.termCount === 1 ? "1 term" : `${plan.termCount} terms`}
                      </td>

                      <td className="px-4 py-4 text-xs text-muted">
                        {plan.submittedAt ? formatInstant(plan.submittedAt) : "Not submitted"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {plans.data && visiblePlans.length > 0 && (
        <p className="text-xs text-muted">
          Select a student to open the plan and its term-by-term course assignments.
        </p>
      )}
    </div>
  );
}
