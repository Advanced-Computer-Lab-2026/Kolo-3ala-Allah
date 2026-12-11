import { useState } from "react";
import { Icon } from "../../../shared/ui/Icon";
import { humanize } from "../../../shared/ui/labels";
import { badge, glassButton, glassPanel, iconLean, spinner } from "../../../shared/ui/styles";
import {
  useInsightsSummaryDetail,
  type InsightsFilters,
  type InsightsSummaryId,
  type InsightsTrendsResponse,
} from "../queries";

const severityBadge: Record<InsightsTrendsResponse["summaries"][number]["severity"], string> = {
  critical: badge.danger,
  warning: badge.warning,
  info: badge.accent,
};

function ExpandedSummaryStudents({
  summaryId,
  filters,
  onSelectStudent,
}: {
  summaryId: InsightsSummaryId;
  filters: InsightsFilters;
  onSelectStudent: (studentId: string) => void;
}) {
  const detail = useInsightsSummaryDetail(summaryId, filters, true);

  if (detail.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 px-4 py-4 text-sm text-muted">
        <span aria-hidden="true" className={spinner} />
        Loading matching students…
      </p>
    );
  }

  if (detail.isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <span>{detail.error.message}</span>
        <button type="button" className={glassButton} onClick={() => void detail.refetch()}>
          Retry
        </button>
      </div>
    );
  }

  if (!detail.data || detail.data.students.length === 0) {
    return (
      <p className="px-4 py-4 text-sm text-muted">
        No students in your scope match this flagged group.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line border-t border-line bg-surface/40">
      {detail.data.students.map((student) => (
        <li key={student.id}>
          <button
            type="button"
            onClick={() => onSelectStudent(student.id)}
            className="group flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-[background-color] duration-150 ease-out hover:bg-wash focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-semibold text-ink">{student.fullName}</span>
                <span className="text-xs text-muted tabular-nums">
                  {student.studentId ?? "ID unassigned"}
                </span>
                {student.major && <span className="text-xs text-muted">· {student.major}</span>}
                {student.currentSemester != null && (
                  <span className="text-xs text-muted">· Semester {student.currentSemester}</span>
                )}
                {student.academicStanding === "probation" && (
                  <span className={badge.warning}>Probation</span>
                )}
              </div>
              <p className="text-xs text-muted">
                <span className="font-medium text-ink">Reason:</span> {student.reason}
                {" · "}
                {humanize(student.studentType)}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-secondary">
              <span className="hidden sm:inline">Details</span>
              <Icon name="arrow" className={`${iconLean} size-4`} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ExpandableSummaryList({
  summaries,
  filters,
  onSelectStudent,
}: {
  summaries: InsightsTrendsResponse["summaries"];
  filters: InsightsFilters;
  onSelectStudent: (studentId: string) => void;
}) {
  const [expanded, setExpanded] = useState<Set<InsightsSummaryId>>(() => new Set());

  const toggle = (id: InsightsSummaryId) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      aria-labelledby="insights-summaries-heading"
      className={`${glassPanel} overflow-hidden`}
    >
      <div className="border-b border-line px-5 py-4">
        <h2 id="insights-summaries-heading" className="text-base font-semibold text-ink">
          Flagged student groups
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Expand any group to inspect the matching students in your scope and open their details.
        </p>
      </div>

      {summaries.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">
          No flagged student groups for this selection.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {summaries.map((summary) => {
            const isExpanded = expanded.has(summary.id);
            const panelId = `insights-summary-panel-${summary.id}`;
            return (
              <li key={summary.id}>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => toggle(summary.id)}
                  className="group flex min-h-11 w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition-[background-color] duration-150 ease-out hover:bg-surface/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`${severityBadge[summary.severity]} tabular-nums`}>
                        {summary.count} {summary.count === 1 ? "student" : "students"}
                      </span>
                      <span className="text-sm font-semibold text-ink">{summary.title}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{summary.description}</p>
                  </div>
                  <Icon
                    name="chevronRight"
                    className={`mt-0.5 size-5 shrink-0 text-muted transition-transform duration-150 ease-out motion-reduce:transition-none ${
                      isExpanded ? "rotate-90 text-accent" : ""
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div id={panelId} className="motion-safe:animate-fade-in">
                    <ExpandedSummaryStudents
                      summaryId={summary.id}
                      filters={filters}
                      onSelectStudent={onSelectStudent}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
