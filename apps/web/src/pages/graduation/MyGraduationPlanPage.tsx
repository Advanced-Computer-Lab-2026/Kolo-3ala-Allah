import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { Icon } from "../../shared/ui/Icon";
import { glassPanel, pageTitle, pageSubtitle, softIcon } from "../../shared/ui/styles";
import { formatInstant, humanize } from "../../shared/ui/labels";
import { useGraduationPlan } from "./queries";
import type { GraduationPlanView } from "./queries";

/**
 * Requirement 114: an Advising Student views their accepted graduation plan.
 * The API only returns the plan after Coordinator acceptance, so a null
 * response means the plan is not (yet) visible to the student.
 */
export function MyGraduationPlanPage() {
  const account = useAccount();
  const role = account.data?.role;
  const isAdvisingStudent = role === "advising-student";

  // Only fetch for the advising student themself; the query stays disabled for
  // other roles, which are redirected away below.
  const planQuery = useGraduationPlan(isAdvisingStudent ? (account.data?.id ?? null) : null);

  if (!isAdvisingStudent) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      <header className="w-full">
        <h1 className={pageTitle}>Graduation plan</h1>
        <p className={pageSubtitle}>
          Your graduation plan appears here once your Coordinator accepts it. Until then, your
          Advisor prepares it and submits it for review.
        </p>
      </header>

      {planQuery.isPending && (
        <section
          className={`${glassPanel} p-6`}
          aria-busy="true"
          aria-label="Loading graduation plan"
        >
          <p className="text-sm text-muted">Loading your graduation plan…</p>
        </section>
      )}

      {planQuery.isError && (
        <div role="alert" className="w-full rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {planQuery.error.message}
          <button
            type="button"
            className="ml-3 font-semibold underline cursor-pointer"
            onClick={() => planQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {!planQuery.isPending && !planQuery.isError && planQuery.data === null && (
        <section className={`${glassPanel} p-8`}>
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
            <span className={softIcon} aria-hidden="true">
              <Icon name="file" />
            </span>
            <h2 className="text-base font-bold text-ink">No accepted plan yet</h2>
            <p className="text-sm leading-relaxed text-muted">
              Your graduation plan is not visible until your Coordinator accepts it. If your Advisor
              has already submitted one, it is awaiting the Coordinator&rsquo;s decision.
            </p>
          </div>
        </section>
      )}

      {planQuery.data && <AcceptedPlanView plan={planQuery.data} />}
    </div>
  );
}

function AcceptedPlanView({ plan }: { plan: GraduationPlanView }) {
  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Acceptance notice (Requirement 113 response, Requirement 114 visibility) */}
      <section
        aria-label="Plan acceptance"
        className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.08em] text-emerald-800 uppercase">
              Accepted by the Coordinator
            </p>
            <p className="mt-1 text-sm font-bold text-emerald-950">
              You can complete the remaining graduation requirements within one year.
            </p>
            {plan.responseNote && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-900">
                Coordinator&rsquo;s response: {plan.responseNote}
              </p>
            )}
          </div>
          <dl className="shrink-0 space-y-1 text-xs text-emerald-900">
            {plan.submittedAt && (
              <div className="flex gap-2">
                <dt className="font-medium text-emerald-800">Submitted</dt>
                <dd>{formatInstant(plan.submittedAt)}</dd>
              </div>
            )}
            {plan.decidedAt && (
              <div className="flex gap-2">
                <dt className="font-medium text-emerald-800">Accepted</dt>
                <dd>{formatInstant(plan.decidedAt)}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {/* Plan summary */}
      <section className={`${glassPanel} grid gap-5 p-6 sm:grid-cols-3`}>
        <div>
          <p className="text-xs font-medium text-muted">Total credit hours</p>
          <p className="mt-1 text-lg font-semibold text-ink">{plan.totalCreditHours}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Planned terms</p>
          <p className="mt-1 text-lg font-semibold text-ink">
            {plan.terms.length === 1 ? "1 term" : `${plan.terms.length} terms`}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Exit exam</p>
          <p className="mt-1 text-lg font-semibold text-ink">
            {plan.exitExamCourse ? plan.exitExamCourse.code : "None"}
          </p>
        </div>
      </section>

      {/* Term-by-term assignments */}
      {plan.terms.map((term) => (
        <section
          key={`${term.season}-${term.academicYear}`}
          className={`${glassPanel} overflow-hidden`}
        >
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">
              {humanize(term.season)} {term.academicYear}
            </h2>
            <span className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
              {term.totalCreditHours} / {term.maxCreditHours} credit hrs
            </span>
          </header>
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Credit hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {term.courses.map((course) => (
                <tr key={course.code}>
                  <td className="px-5 py-3">
                    <strong className="text-ink">{course.code}</strong>
                    <span className="block text-sm text-muted">{course.name}</span>
                  </td>
                  <td className="px-5 py-3 text-ink">{course.creditHours ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      {/* Exit exam course, when the plan replaces a failed course with an exit exam */}
      {plan.exitExamCourse && (
        <section className={`${glassPanel} p-5`}>
          <h2 className="text-base font-bold text-ink">Exit exam</h2>
          <p className="mt-1 text-xs text-muted">
            This failed course is represented by an approved exit exam instead of a term placement.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm">
            <strong className="text-ink">{plan.exitExamCourse.code}</strong>
            <span className="text-muted text-xs">{plan.exitExamCourse.name}</span>
            {typeof plan.exitExamCourse.creditHours === "number" && (
              <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                {plan.exitExamCourse.creditHours} hrs
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
