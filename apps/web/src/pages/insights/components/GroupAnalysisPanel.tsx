import { Icon } from "../../../shared/ui/Icon";
import {
  badge,
  contentPanel,
  glassButton,
  spinner,
  subsectionHeading,
} from "../../../shared/ui/styles";
import { formatUtcInstant, useGroupAnalysis, type InsightsFilters } from "../queries";
import { InsightsDisclosure } from "./InsightsDisclosure";

const priorityBadge = {
  high: badge.danger,
  medium: badge.warning,
  low: badge.neutral,
} as const;

export function GroupAnalysisPanel({
  filters,
  enabled,
  studentCount,
}: {
  filters: InsightsFilters;
  enabled: boolean;
  studentCount?: number | undefined;
}) {
  const query = useGroupAnalysis(filters, enabled);
  const analysis = query.data?.analysis;
  const error = query.error?.message ?? query.data?.generationError;

  return (
    <section aria-labelledby="insights-group-ai-heading" className={`${contentPanel} min-w-0`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
        <h2
          id="insights-group-ai-heading"
          className={`text-lg font-semibold flex items-center gap-2`}
        >
          <Icon name="sparkles" className="size-4 text-accent" />
          AI summary
        </h2>
        {analysis && <span className="text-xs text-muted">Advisory only</span>}
      </header>
      <div className="space-y-2 px-4 py-4 sm:px-5">
        {analysis && (
          <p className="max-w-prose text-sm leading-relaxed wrap-anywhere text-ink">
            {analysis.summary}
          </p>
        )}
        {analysis?.isStale && (
          <p className="text-sm text-amber-800">Out of date. {analysis.staleReason}</p>
        )}
        {query.isFetching || query.isPending ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted">
            <span aria-hidden="true" className={spinner} />
            {analysis ? "Updating AI summary…" : "Preparing AI summary…"}
          </p>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 text-sm text-danger"
          >
            <span className="min-w-0 wrap-anywhere">{error}</span>
            <button type="button" className={glassButton} onClick={() => void query.refetch()}>
              Retry
            </button>
          </div>
        ) : (
          !analysis && (
            <p className="text-sm text-muted">
              {studentCount === 0
                ? "No students match this selection."
                : "An AI summary is unavailable for this selection."}
            </p>
          )
        )}
      </div>

      {analysis && (
        <div className="border-t border-line">
          <InsightsDisclosure title="Conclusions and recommended actions">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-3 text-xs text-muted">
              <span>
                <span className="font-medium text-ink">Model:</span> {analysis.model}
              </span>
              <span className="tabular-nums">
                <span className="font-medium text-ink">Generated:</span>{" "}
                {formatUtcInstant(analysis.generatedAt)}
              </span>
              {analysis.latestRecordAt && (
                <span className="tabular-nums">
                  <span className="font-medium text-ink">Latest record used:</span>{" "}
                  {formatUtcInstant(analysis.latestRecordAt)}
                </span>
              )}
            </div>

            {analysis.conclusions.length > 0 && (
              <div className="space-y-2">
                <h3 className={`${subsectionHeading}`}>Conclusions</h3>
                <ul className="divide-y divide-line">
                  {analysis.conclusions.map((item, index) => (
                    <li key={index} className="py-2 text-sm first:pt-0">
                      <div className="flex flex-wrap items-start gap-2">
                        <p className="min-w-0 flex-1 text-ink">{item.text}</p>
                        {item.isHypothesis && (
                          <span className={badge.warning}>Suggested cause</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        <span className="font-medium text-ink">Based on:</span> {item.citedMetric}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.recommendedActions.length > 0 && (
              <div className="space-y-2">
                <h3 className={`${subsectionHeading} mt-4`}>Recommended actions</h3>
                <ul className="divide-y divide-line">
                  {analysis.recommendedActions.map((action, index) => (
                    <li key={index} className="py-2 text-sm first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="min-w-0 wrap-anywhere font-semibold text-ink">
                          {action.title}
                        </h4>
                        <span className={priorityBadge[action.priority]}>
                          {action.priority.charAt(0).toUpperCase() + action.priority.slice(1)}{" "}
                          priority
                        </span>
                      </div>
                      <p className="mt-1 text-ink">{action.detail}</p>
                      <p className="mt-1.5 text-xs text-muted">
                        <span className="font-medium text-ink">Based on:</span> {action.citedMetric}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-muted">{analysis.advisoryNotice}</p>
          </InsightsDisclosure>
        </div>
      )}
    </section>
  );
}
