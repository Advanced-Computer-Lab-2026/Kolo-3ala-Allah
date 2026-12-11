import { useEffect } from "react";
import { Icon } from "../../../shared/ui/Icon";
import { badge, glassButton, glassPanel, primaryButton, spinner } from "../../../shared/ui/styles";
import {
  formatUtcInstant,
  useGroupAnalysis,
  useRegenerateGroupAnalysis,
  type InsightsFilters,
} from "../queries";

const priorityBadge = {
  high: badge.danger,
  medium: badge.warning,
  low: badge.neutral,
} as const;

export function GroupAnalysisPanel({
  filters,
  studentCount,
}: {
  filters: InsightsFilters;
  studentCount: number;
}) {
  const query = useGroupAnalysis(filters);
  const regenerate = useRegenerateGroupAnalysis();
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    regenerate.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  const data = query.data;
  const analysis = data?.analysis ?? null;
  const canRegenerate = data?.canRegenerate ?? false;

  const triggerRegenerate = () => {
    regenerate.mutate(filters);
  };

  return (
    <section aria-labelledby="insights-group-ai-heading" className={`${glassPanel} p-5 space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="insights-group-ai-heading" className="text-base font-semibold text-ink">
              Group AI analysis
            </h2>
            <span className={badge.accent}>
              <Icon name="sparkles" className="size-3.5" />
              AI-generated · Advisory only
            </span>
          </div>
          <p className="text-sm text-muted">
            Summarizes aggregated trends for your current scope and filters. No student names, IDs,
            or emails are sent to the AI.
          </p>
        </div>

        {canRegenerate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={triggerRegenerate}
              disabled={regenerate.isPending || studentCount === 0}
              className={analysis && !analysis.isStale ? glassButton : primaryButton}
            >
              {regenerate.isPending && <span aria-hidden="true" className={spinner} />}
              {regenerate.isPending ? "Generating…" : analysis ? "Regenerate" : "Generate analysis"}
            </button>
          </div>
        )}
      </div>

      {regenerate.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 motion-safe:animate-rise"
        >
          <span className="min-w-0 font-medium">{regenerate.error.message}</span>
          <button
            type="button"
            onClick={triggerRegenerate}
            disabled={regenerate.isPending}
            className={glassButton}
          >
            Retry
          </button>
        </div>
      )}

      {query.isPending ? (
        <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted">
          <span aria-hidden="true" className={spinner} />
          Checking cached group analysis…
        </p>
      ) : query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{query.error.message}</span>
          <button type="button" onClick={() => void query.refetch()} className={glassButton}>
            Retry
          </button>
        </div>
      ) : !analysis ? (
        <div className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-5 text-sm text-muted">
          {studentCount === 0 ? (
            <p>No students match the current filters, so group analysis is unavailable.</p>
          ) : (
            <p>
              No cached AI group analysis exists for this scope and filter combination yet. Select{" "}
              <span className="font-semibold text-ink">Generate analysis</span> to run it on demand
              from aggregated metrics only.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {analysis.isStale && (
            <div
              role="status"
              className="flex flex-wrap items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <span className={badge.warning}>Out of date</span>
              <p className="min-w-0 flex-1">
                {analysis.staleReason ??
                  "Underlying academic records changed after this analysis was generated. Regenerate to refresh."}
              </p>
            </div>
          )}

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

          <p className="text-sm leading-relaxed text-ink">{analysis.summary}</p>

          {analysis.conclusions.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-ink">Conclusions</h3>
              <ul className="space-y-2.5">
                {analysis.conclusions.map((item, index) => (
                  <li
                    key={index}
                    className="rounded-lg border border-line bg-surface/40 px-4 py-3 text-sm"
                  >
                    <div className="flex flex-wrap items-start gap-2">
                      <p className="min-w-0 flex-1 text-ink">{item.text}</p>
                      {item.isHypothesis && <span className={badge.warning}>Suggested cause</span>}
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
              <h3 className="text-sm font-semibold text-ink">Recommended actions</h3>
              <ul className="space-y-2.5">
                {analysis.recommendedActions.map((action, index) => (
                  <li
                    key={index}
                    className="rounded-lg border border-line bg-white px-4 py-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{action.title}</span>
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
        </div>
      )}
    </section>
  );
}
