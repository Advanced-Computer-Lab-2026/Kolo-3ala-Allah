import { useContext } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { Icon } from "../../../shared/ui/Icon";
import { humanize } from "../../../shared/ui/labels";
import { DetailRow, DetailRows, PanelSection } from "../../../shared/ui/SidePanel";
import { badge, glassButton, primaryButton, spinner } from "../../../shared/ui/styles";
import {
  formatUtcInstant,
  InsightsApiError,
  useRegenerateStudentRecommendations,
  useStudentRecommendations,
} from "../queries";

const STAFF_ROLES = new Set(["advisor", "coordinator", "administrator"]);

function StudentRecommendationsContent({
  studentId,
  isUnassignedAdvisorTarget,
}: {
  studentId: string;
  isUnassignedAdvisorTarget: boolean;
}) {
  const query = useStudentRecommendations(studentId, !isUnassignedAdvisorTarget);
  const regenerate = useRegenerateStudentRecommendations(studentId);

  if (isUnassignedAdvisorTarget) {
    return (
      <PanelSection title="AI recommendations">
        <p className="text-sm text-muted">
          AI recommendations are only available for students assigned to you.
        </p>
      </PanelSection>
    );
  }

  if (query.isError && query.error instanceof InsightsApiError && query.error.status === 403) {
    return (
      <PanelSection title="AI recommendations">
        <p className="text-sm text-muted">
          AI recommendations are only available for students within your access scope.
        </p>
      </PanelSection>
    );
  }

  const data = query.data;
  const recommendation = data?.recommendation ?? null;
  const rules = data?.rulesContext ?? null;
  const history = data?.semesterHistory ?? [];

  return (
    <PanelSection
      title="AI recommendations"
      description="Rule-grounded advisory guidance based on this student's academic record."
      aside={
        <span className={badge.accent}>
          <Icon name="sparkles" className="size-3.5" />
          Advisory only
        </span>
      }
    >
      {query.isPending ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
          <span aria-hidden="true" className={spinner} />
          Loading recommendations…
        </p>
      ) : query.isError ? (
        <div
          role="alert"
          className="space-y-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800"
        >
          <p className="font-medium">{query.error.message}</p>
          <button type="button" className={glassButton} onClick={() => void query.refetch()}>
            Retry
          </button>
        </div>
      ) : data && rules ? (
        <div className="space-y-5">
          {/* Rule-grounded constraints summary */}
          <div className="rounded-lg border border-line bg-surface/50 p-3.5 space-y-2">
            <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">
              Rule constraints
            </h4>
            <DetailRows>
              <DetailRow label="Target term">
                {rules.targetTerm
                  ? `${rules.targetTerm.name} (${humanize(rules.targetTerm.season)}, ${rules.targetTerm.academicYear})`
                  : "No active or upcoming term"}
              </DetailRow>
              <DetailRow label="Hour allowance" className="tabular-nums">
                {rules.creditHourAllowance
                  ? `${rules.creditHourAllowance.allowedHours} hrs (standard ${rules.creditHourAllowance.standardHours} hrs${
                      rules.creditHourAllowance.reductionPercent > 0
                        ? `, ${rules.creditHourAllowance.reductionPercent}% probation reduction`
                        : ""
                    })`
                  : "Not recorded"}
              </DetailRow>
              <DetailRow label="Eligible courses">
                {rules.eligibleCourses.length === 0 ? (
                  <span className="text-muted">None identified</span>
                ) : (
                  <div className="space-y-1.5">
                    <span className="tabular-nums">
                      {rules.eligibleCourses.length}{" "}
                      {rules.eligibleCourses.length === 1 ? "course" : "courses"}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {rules.eligibleCourses.slice(0, 6).map((course) => (
                        <span
                          key={course.code}
                          className={course.isMandatory ? badge.warning : badge.neutral}
                        >
                          {course.code}
                          {course.isMandatory ? " · Mandatory" : ""}
                        </span>
                      ))}
                      {rules.eligibleCourses.length > 6 && (
                        <span className={badge.neutral}>
                          +{rules.eligibleCourses.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </DetailRow>
              <DetailRow label="Bachelor eligibility">
                {rules.bachelorEligibility ? (
                  rules.bachelorEligibility.eligible ? (
                    <span className={badge.success}>Eligible</span>
                  ) : (
                    <div className="space-y-1">
                      <span className={badge.warning}>Not yet eligible</span>
                      <p className="text-xs font-normal text-muted">
                        {[
                          rules.bachelorEligibility.missingCourses.length > 0
                            ? `${rules.bachelorEligibility.missingCourses.length} missing sem 1–6`
                            : null,
                          !rules.bachelorEligibility.englishComplete
                            ? "English / RPW incomplete"
                            : null,
                          rules.bachelorEligibility.failedCourses.length > 0
                            ? `${rules.bachelorEligibility.failedCourses.length} failed`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Requirements incomplete"}
                      </p>
                    </div>
                  )
                ) : (
                  <span className="text-muted">Not applicable</span>
                )}
              </DetailRow>
            </DetailRows>
          </div>

          {/* Cached per-student AI recommendation */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-ink">Staff advisory assessment</h4>
              {data.canRegenerate && (
                <button
                  type="button"
                  onClick={() => regenerate.mutate()}
                  disabled={regenerate.isPending}
                  className={
                    recommendation && !recommendation.isStale ? glassButton : primaryButton
                  }
                >
                  {regenerate.isPending && <span aria-hidden="true" className={spinner} />}
                  {regenerate.isPending
                    ? "Generating…"
                    : recommendation
                      ? "Regenerate"
                      : "Generate recommendation"}
                </button>
              )}
            </div>

            {regenerate.isError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
              >
                <span className="min-w-0 font-medium">{regenerate.error.message}</span>
                <button
                  type="button"
                  className={glassButton}
                  onClick={() => regenerate.mutate()}
                  disabled={regenerate.isPending}
                >
                  Retry
                </button>
              </div>
            )}

            {!recommendation ? (
              <p className="rounded-lg border border-dashed border-line bg-surface/40 px-3.5 py-4 text-sm text-muted">
                No cached AI recommendation for this student yet. Generate one on demand using their
                anonymized academic record and rule constraints.
              </p>
            ) : (
              <div className="space-y-3 rounded-lg border border-line bg-white p-3.5">
                {recommendation.isStale && (
                  <div
                    role="status"
                    className="flex flex-wrap items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                  >
                    <span className={badge.warning}>Out of date</span>
                    <span className="min-w-0 flex-1">
                      {recommendation.staleReason ??
                        "Underlying student records changed after this recommendation was generated."}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>
                    <span className="font-medium text-ink">AI-generated · Model:</span>{" "}
                    {recommendation.model}
                  </span>
                  <span className="tabular-nums">
                    <span className="font-medium text-ink">Generated:</span>{" "}
                    {formatUtcInstant(recommendation.generatedAt)}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-ink">{recommendation.assessment}</p>

                {recommendation.nextSteps.length > 0 && (
                  <ul className="space-y-2.5 border-t border-line pt-3">
                    {recommendation.nextSteps.map((step, index) => (
                      <li key={index} className="space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-ink">{step.title}</span>
                          <span className={badge.neutral}>{humanize(step.category)}</span>
                        </div>
                        <p className="text-ink">{step.detail}</p>
                        {step.recommendedCourses.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {step.recommendedCourses.map((code) => (
                              <span key={code} className={badge.accent}>
                                {code}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-xs text-muted">
                          <span className="font-medium text-ink">Based on:</span> {step.citedFact}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                <p className="border-t border-line pt-2 text-xs text-muted">
                  {recommendation.advisoryNotice}
                </p>
              </div>
            )}
          </div>

          {/* Per-semester notifications sent to the student */}
          <div className="space-y-2.5 border-t border-line pt-4">
            <h4 className="text-sm font-semibold text-ink">Semester notifications sent</h4>
            {history.length === 0 ? (
              <p className="text-sm text-muted">
                No per-semester AI recommendation notifications have been sent to this student yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-2 rounded-lg border border-line bg-surface/40 p-3.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {item.termName} · {item.academicYear}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={badge.neutral}>{humanize(item.termSeason)}</span>
                        {item.isStale && <span className={badge.warning}>Out of date</span>}
                      </div>
                    </div>
                    <p className="font-medium text-ink">{item.title}</p>
                    <p className="text-muted">{item.body}</p>
                    {item.steps.length > 0 && (
                      <ul className="space-y-1.5 border-t border-line pt-2 text-xs">
                        {item.steps.map((step, index) => (
                          <li key={index} className="space-y-0.5">
                            <p className="font-medium text-ink">{step.summary}</p>
                            <p className="text-muted">{step.detail}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-muted tabular-nums">
                      <span>Model: {item.model}</span>
                      <span>Generated: {formatUtcInstant(item.generatedAt)}</span>
                      <span>
                        Sent: {item.notifiedAt ? formatUtcInstant(item.notifiedAt) : "Not yet sent"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </PanelSection>
  );
}

export function StudentRecommendationsSection({
  studentId,
  role,
  viewerId,
  assignedAdvisorId,
}: {
  studentId: string;
  role: string | undefined;
  viewerId: string | undefined;
  assignedAdvisorId: string | null | undefined;
}) {
  const queryClient = useContext(QueryClientContext);
  if (!queryClient || !role || !STAFF_ROLES.has(role)) return null;

  const isUnassignedAdvisorTarget =
    role === "advisor" && (!viewerId || assignedAdvisorId !== viewerId);

  return (
    <StudentRecommendationsContent
      studentId={studentId}
      isUnassignedAdvisorTarget={isUnassignedAdvisorTarget}
    />
  );
}
