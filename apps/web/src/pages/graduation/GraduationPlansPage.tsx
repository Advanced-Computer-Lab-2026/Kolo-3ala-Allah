import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useAccount } from "../accounts/session";
import { glassPanel, fieldInput, pageTitle, pageSubtitle } from "../../shared/ui/styles";
import { humanize, formatInstant } from "../../shared/ui/labels";
import { useGraduationPlans, type GraduationPlanListItem } from "./queries";

type PlanStatus = GraduationPlanListItem["status"];

const statusStyles: Record<PlanStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  submitted: "border-amber-200 bg-amber-50 text-amber-800",
  accepted: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-rose-200 bg-rose-50 text-rose-800",
};

const statusFilterLabel = "text-xs font-medium text-muted";

export function GraduationPlansPage() {
  const account = useAccount();
  const navigate = useNavigate();
  const role = account.data?.role;
  const isAdvisor = role === "advisor";
  const isCoordinator = role === "coordinator";
  const canView = isAdvisor || isCoordinator;

  const plans = useGraduationPlans(canView);
  const [statusFilter, setStatusFilter] = useState<PlanStatus | "">("");

  // Requirement 110: an Advisor sees the plans they submitted (and their private
  // drafts); a Coordinator sees every submitted plan from all advisors.
  const statusOptions = isAdvisor
    ? (["draft", "submitted", "accepted", "rejected"] as const)
    : (["submitted", "accepted", "rejected"] as const);

  const visiblePlans = useMemo(() => {
    if (!plans.data) return [];
    if (!statusFilter) return plans.data;
    return plans.data.filter((plan) => plan.status === statusFilter);
  }, [plans.data, statusFilter]);

  if (!canView) {
    return <Navigate to="/" replace />;
  }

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

      <div className={`${glassPanel} flex flex-wrap items-center gap-3 p-4`}>
        <label className={statusFilterLabel} htmlFor="graduation-plan-status-filter">
          Status
        </label>
        <select
          className={`${fieldInput} w-auto`}
          id="graduation-plan-status-filter"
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

        {plans.data && (
          <span className="ml-auto text-xs font-semibold text-muted">
            {visiblePlans.length === 1 ? "1 plan" : `${visiblePlans.length} plans`}
          </span>
        )}
      </div>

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
              {statusFilter
                ? `No graduation plans have the status “${humanize(statusFilter)}”.`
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
