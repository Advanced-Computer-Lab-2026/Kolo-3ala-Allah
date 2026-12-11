import { humanize } from "../../../shared/ui/labels";
import {
  badge,
  cellSecondary,
  glassPanel,
  table,
  tableBody,
  tableCell,
  tableHead,
  tableNumeric,
  tableRow,
  tableWrap,
} from "../../../shared/ui/styles";
import type { InsightsTrendsResponse } from "../queries";

const GPA_BEST = 0.7;
const GPA_WORST = 5.0;
const GPA_PROBATION = 3.7;

function formatRatePercent(rate: number | null, count: number, total: number): string {
  if (rate == null || total <= 0) return "No data";
  const ratio = count / total;
  const pct = ratio * 100;
  const normalized = Math.abs(rate - ratio) <= Math.abs(rate - pct) ? rate * 100 : rate;
  const rounded = Math.round(normalized * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`;
}

function formatDurationHours(hours: number | null): string {
  if (hours == null) return "No data";
  if (hours < 24) {
    const rounded = Math.round(hours * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)} hrs`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${Number.isInteger(days) ? days.toFixed(0) : days.toFixed(1)} days`;
}

function gpaToY(gpa: number, top: number, bottom: number): number {
  const clamped = Math.min(GPA_WORST, Math.max(GPA_BEST, gpa));
  const ratio = (clamped - GPA_BEST) / (GPA_WORST - GPA_BEST);
  return top + ratio * (bottom - top);
}

function GpaTrendSvg({ points }: { points: InsightsTrendsResponse["gpaTrend"] }) {
  const width = 680;
  const height = 240;
  const padLeft = 88;
  const padRight = 28;
  const padTop = 28;
  const padBottom = 52;
  const plotWidth = width - padLeft - padRight;

  const xForIndex = (index: number) => {
    if (points.length <= 1) return padLeft + plotWidth / 2;
    return padLeft + (index / (points.length - 1)) * plotWidth;
  };

  const yTicks = [
    { value: 0.7, label: "0.70 (Best)" },
    { value: 2.0, label: "2.00" },
    { value: 3.7, label: "3.70 (Probation)" },
    { value: 5.0, label: "5.00 (Worst)" },
  ];

  const plotted = points.map((point, index) => ({
    ...point,
    x: xForIndex(index),
    y: point.averageGpa != null ? gpaToY(point.averageGpa, padTop, height - padBottom) : null,
  }));

  const segments: Array<Array<{ x: number; y: number }>> = [];
  let currentSegment: Array<{ x: number; y: number }> = [];
  for (const point of plotted) {
    if (point.y != null) {
      currentSegment.push({ x: point.x, y: point.y });
    } else if (currentSegment.length > 0) {
      segments.push(currentSegment);
      currentSegment = [];
    }
  }
  if (currentSegment.length > 0) segments.push(currentSegment);

  const probationY = gpaToY(GPA_PROBATION, padTop, height - padBottom);
  const summaryText = points
    .map(
      (point) =>
        `${point.termName}: ${
          point.averageGpa != null
            ? `average GPA ${point.averageGpa.toFixed(2)}`
            : "no graded results"
        }`,
    )
    .join("; ");

  return (
    <div className="w-full overflow-x-auto overscroll-x-contain">
      <svg
        role="img"
        aria-label={`Term GPA trend chart on GUC scale where lower is better and probation starts at 3.70. ${summaryText}`}
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto min-w-[320px] w-full"
      >
        {yTicks.map((tick) => {
          const y = gpaToY(tick.value, padTop, height - padBottom);
          const isProbation = tick.value === GPA_PROBATION;
          return (
            <g key={tick.value}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={isProbation ? "#b45309" : "#d8ddd8"}
                strokeWidth={isProbation ? 1.5 : 1}
                strokeDasharray={isProbation ? "6 4" : undefined}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill={isProbation ? "#92400e" : "#596373"}
                fontWeight={isProbation ? "600" : "500"}
              >
                {tick.label}
              </text>
            </g>
          );
        })}

        <text
          x={width - padRight}
          y={probationY - 6}
          textAnchor="end"
          fontSize="11"
          fill="#92400e"
          fontWeight="600"
        >
          Probation ≥ 3.70
        </text>

        {segments.map((segment, index) =>
          segment.length > 1 ? (
            <polyline
              key={index}
              fill="none"
              stroke="#17675f"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={segment.map((p) => `${p.x},${p.y}`).join(" ")}
            />
          ) : null,
        )}

        {plotted.map((point) => {
          const onProbation = point.averageGpa != null && point.averageGpa >= GPA_PROBATION;
          return (
            <g key={point.academicTermId}>
              {point.y != null && point.averageGpa != null ? (
                <>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="5.5"
                    fill={onProbation ? "#b45309" : "#17675f"}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={point.x}
                    y={Math.max(14, point.y - 10)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={onProbation ? "#92400e" : "#202c39"}
                  >
                    {point.averageGpa.toFixed(2)}
                  </text>
                </>
              ) : (
                <>
                  <circle
                    cx={point.x}
                    cy={(padTop + (height - padBottom)) / 2}
                    r="4.5"
                    fill="#ffffff"
                    stroke="#596373"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={point.x}
                    y={(padTop + (height - padBottom)) / 2 - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#596373"
                  >
                    No results
                  </text>
                </>
              )}
              <text
                x={point.x}
                y={height - 26}
                textAnchor="middle"
                fontSize="11"
                fontWeight="500"
                fill="#202c39"
              >
                {point.termName}
              </text>
              <text x={point.x} y={height - 11} textAnchor="middle" fontSize="10" fill="#596373">
                {point.academicYear}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const bucketTone: Record<
  InsightsTrendsResponse["progress"]["buckets"][number]["status"],
  { bar: string; badge: string }
> = {
  "on-track": { bar: "bg-emerald-600", badge: badge.success },
  "slightly-behind": { bar: "bg-amber-500", badge: badge.warning },
  "significantly-behind": { bar: "bg-red-700", badge: badge.danger },
  "no-data": { bar: "bg-line", badge: badge.neutral },
};

export function TrendsCharts({ trends }: { trends: InsightsTrendsResponse }) {
  const hasAnyGpaPoint = trends.gpaTrend.some((point) => point.averageGpa != null);
  const progressTotal = trends.progress.evaluatedStudentCount + trends.progress.missingDataCount;
  const hasBachelorData =
    trends.bachelorEligibility.evaluatedStudentCount > 0 ||
    trends.bachelorEligibility.notApplicableCount > 0;
  const hasAdvisingData =
    trends.advising.advisingStudentCount > 0 ||
    trends.advising.reasonBreakdown.length > 0 ||
    trends.advising.workflowStatuses.length > 0 ||
    trends.advising.blockingSteps.length > 0;

  return (
    <div className="space-y-6">
      {/* 1. Term GPA trend */}
      <section aria-labelledby="insights-gpa-heading" className={`${glassPanel} p-5 space-y-4`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 id="insights-gpa-heading" className="text-base font-semibold text-ink">
              Term GPA trend
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Lower is better on the GUC scale (0.70 best, 5.00 worst) — probation begins at 3.70.
            </p>
          </div>
          <span className={badge.neutral}>Weighted by credit hours</span>
        </div>

        {trends.gpaTrend.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
            No recorded term results for this selection.
          </p>
        ) : (
          <>
            {hasAnyGpaPoint ? (
              <GpaTrendSvg points={trends.gpaTrend} />
            ) : (
              <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-4 text-sm text-muted">
                No graded results recorded across the covered terms yet.
              </p>
            )}
            <div className={tableWrap}>
              <table className={table}>
                <caption className="sr-only">
                  Term GPA trend table (GUC scale: lower GPA is better; probation starts at 3.70)
                </caption>
                <thead className={tableHead}>
                  <tr>
                    <th scope="col">Term</th>
                    <th scope="col" className={tableNumeric}>
                      Average GPA
                    </th>
                    <th scope="col" className={tableNumeric}>
                      Graded students
                    </th>
                    <th scope="col" className={tableNumeric}>
                      Good standing
                    </th>
                    <th scope="col" className={tableNumeric}>
                      Probation
                    </th>
                  </tr>
                </thead>
                <tbody className={tableBody}>
                  {trends.gpaTrend.map((point) => (
                    <tr key={point.academicTermId} className={tableRow}>
                      <td className={tableCell}>
                        <span className="font-medium text-ink">{point.termName}</span>
                        <span className={cellSecondary}>
                          {point.academicYear} · {humanize(point.season)}
                        </span>
                      </td>
                      <td className={`${tableCell} ${tableNumeric}`}>
                        {point.averageGpa != null ? (
                          <span
                            className={
                              point.averageGpa >= GPA_PROBATION ? badge.warning : badge.success
                            }
                          >
                            {point.averageGpa.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">No graded results</span>
                        )}
                      </td>
                      <td className={`${tableCell} ${tableNumeric}`}>{point.studentCount}</td>
                      <td className={`${tableCell} ${tableNumeric}`}>{point.goodStandingCount}</td>
                      <td className={`${tableCell} ${tableNumeric}`}>{point.probationCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* 2. Academic standing transitions */}
      <section
        aria-labelledby="insights-standing-heading"
        className={`${glassPanel} p-5 space-y-4`}
      >
        <div>
          <h2 id="insights-standing-heading" className="text-base font-semibold text-ink">
            Academic standing transitions
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Per-term counts of students in good standing, on probation, and moving between
            standings.
          </p>
        </div>

        {trends.standingTransitions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
            No academic standing history recorded for this selection.
          </p>
        ) : (
          <div className={tableWrap}>
            <table className={table}>
              <thead className={tableHead}>
                <tr>
                  <th scope="col">Term</th>
                  <th scope="col" className={tableNumeric}>
                    Good standing
                  </th>
                  <th scope="col" className={tableNumeric}>
                    On probation
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Moved onto probation
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Moved off probation
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Stayed on probation
                  </th>
                </tr>
              </thead>
              <tbody className={tableBody}>
                {trends.standingTransitions.map((row) => (
                  <tr key={row.academicTermId} className={tableRow}>
                    <td className={tableCell}>
                      <span className="font-medium text-ink">{row.termName}</span>
                      <span className={cellSecondary}>
                        {row.academicYear} · {humanize(row.season)}
                      </span>
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>{row.goodStandingCount}</td>
                    <td className={`${tableCell} ${tableNumeric}`}>{row.probationCount}</td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      {row.movedOntoProbation > 0 ? (
                        <span className={badge.danger}>{row.movedOntoProbation}</span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      {row.movedOffProbation > 0 ? (
                        <span className={badge.success}>{row.movedOffProbation}</span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      {row.stayedOnProbation > 0 ? (
                        <span className={badge.warning}>{row.stayedOnProbation}</span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Course pass, fail & makeup rates */}
      <section aria-labelledby="insights-courses-heading" className={`${glassPanel} p-5 space-y-4`}>
        <div>
          <h2 id="insights-courses-heading" className="text-base font-semibold text-ink">
            Course pass, fail &amp; makeup rates
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Outcome breakdown per course and term from recorded course attempts.
          </p>
        </div>

        {trends.courseRates.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
            No recorded course attempts for this selection.
          </p>
        ) : (
          <div className={tableWrap}>
            <table className={table}>
              <thead className={tableHead}>
                <tr>
                  <th scope="col">Course</th>
                  <th scope="col">Term</th>
                  <th scope="col" className={tableNumeric}>
                    Attempts
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Pass rate
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Fail rate
                  </th>
                  <th scope="col" className={tableNumeric}>
                    Makeup rate
                  </th>
                </tr>
              </thead>
              <tbody className={tableBody}>
                {trends.courseRates.map((course) => (
                  <tr key={`${course.academicTermId}-${course.courseCode}`} className={tableRow}>
                    <td className={tableCell}>
                      <span className="font-medium text-ink">{course.courseCode}</span>
                      <span className={cellSecondary}>{course.courseName}</span>
                    </td>
                    <td className={tableCell}>{course.termName}</td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      <span>{course.totalAttempts}</span>
                      <span className={cellSecondary}>
                        {course.passedCount} passed · {course.failedCount} failed
                      </span>
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      {formatRatePercent(course.passRate, course.passedCount, course.totalAttempts)}
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      {course.failedCount > 0 ? (
                        <span className="font-medium text-red-800">
                          {formatRatePercent(
                            course.failRate,
                            course.failedCount,
                            course.totalAttempts,
                          )}
                        </span>
                      ) : (
                        formatRatePercent(course.failRate, course.failedCount, course.totalAttempts)
                      )}
                    </td>
                    <td className={`${tableCell} ${tableNumeric}`}>
                      <span>
                        {formatRatePercent(
                          course.makeupRate,
                          course.makeupCount,
                          course.totalAttempts,
                        )}
                      </span>
                      {course.makeupCount > 0 && (
                        <span className={cellSecondary}>
                          {course.makeupPassCount}/{course.makeupCount} passed makeup
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4 & 5. Progress against expected hours + Bachelor eligibility gaps */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="insights-progress-heading"
          className={`${glassPanel} min-w-0 p-5 space-y-4`}
        >
          <div>
            <h2 id="insights-progress-heading" className="text-base font-semibold text-ink">
              Progress against expected hours
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Completed credit hours compared against expected hours for each student&apos;s
              semester.
            </p>
          </div>

          {progressTotal === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
              No credit-hour progress data for this selection.
            </p>
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-1 gap-3 border-b border-line pb-4 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted">Average completed hours</dt>
                  <dd className="mt-1 font-semibold text-ink tabular-nums">
                    {trends.progress.averageCompletedHours != null
                      ? `${trends.progress.averageCompletedHours.toFixed(1)} hrs`
                      : "No data"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted">Average expected hours</dt>
                  <dd className="mt-1 font-semibold text-ink tabular-nums">
                    {trends.progress.averageExpectedHours != null
                      ? `${trends.progress.averageExpectedHours.toFixed(1)} hrs`
                      : "No data"}
                  </dd>
                </div>
              </dl>

              <ul className="space-y-3" aria-label="Progress distribution">
                {trends.progress.buckets.map((bucket) => {
                  const pct =
                    progressTotal > 0 ? Math.round((bucket.studentCount / progressTotal) * 100) : 0;
                  const tone = bucketTone[bucket.status];
                  return (
                    <li key={bucket.status} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-ink">{bucket.label}</span>
                        <span className="text-xs text-muted tabular-nums">
                          {bucket.studentCount} {bucket.studentCount === 1 ? "student" : "students"}{" "}
                          ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                        <div
                          className={`h-full rounded-full ${tone.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section
          aria-labelledby="insights-bachelor-heading"
          className={`${glassPanel} min-w-0 p-5 space-y-4`}
        >
          <div>
            <h2 id="insights-bachelor-heading" className="text-base font-semibold text-ink">
              Bachelor eligibility gaps
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Tracks semester 1–6 prerequisites, English / RPW completion (AS 102 / RPW 401), and
              failed-course limits.
            </p>
          </div>

          {!hasBachelorData ? (
            <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
              No bachelor-eligibility records for this selection.
            </p>
          ) : (
            <dl className="divide-y divide-line text-sm">
              <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
                <dt className="text-muted">Evaluated students</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {trends.bachelorEligibility.evaluatedStudentCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">Eligible for bachelor project</dt>
                <dd>
                  <span className={`${badge.success} tabular-nums`}>
                    {trends.bachelorEligibility.eligibleCount}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">Not yet eligible</dt>
                <dd>
                  <span
                    className={`${
                      trends.bachelorEligibility.ineligibleCount > 0 ? badge.warning : badge.neutral
                    } tabular-nums`}
                  >
                    {trends.bachelorEligibility.ineligibleCount}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">Missing semester 1–6 courses</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {trends.bachelorEligibility.missingSem1To6Count}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">Missing English / RPW (AS 102 / RPW 401)</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {trends.bachelorEligibility.missingEnglishRpwCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-muted">Failed-course limit exceeded</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {trends.bachelorEligibility.failedLimitExceededCount}
                </dd>
              </div>
              {trends.bachelorEligibility.notApplicableCount > 0 && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted">Not applicable (other or undeclared major)</dt>
                  <dd className="text-muted tabular-nums">
                    {trends.bachelorEligibility.notApplicableCount}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </section>
      </div>

      {/* 6. Advising overview */}
      <section
        aria-labelledby="insights-advising-heading"
        className={`${glassPanel} p-5 space-y-4`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 id="insights-advising-heading" className="text-base font-semibold text-ink">
              Advising overview
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Advising triggers, workflow stages with average time in stage, and current blocking
              steps.
            </p>
          </div>
          <span className={`${badge.neutral} tabular-nums`}>
            {trends.advising.advisingStudentCount} advising{" "}
            {trends.advising.advisingStudentCount === 1 ? "student" : "students"}
          </span>
        </div>

        {!hasAdvisingData ? (
          <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-sm text-muted">
            No advising students in this selection.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold text-ink">Advising reasons</h3>
              {trends.advising.reasonBreakdown.length === 0 ? (
                <p className="text-sm text-muted">No recorded advising reasons.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {trends.advising.reasonBreakdown.map((item) => (
                    <li
                      key={item.reason}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0"
                    >
                      <span className="min-w-0 text-ink">{humanize(item.reason)}</span>
                      <span className="shrink-0 font-semibold text-ink tabular-nums">
                        {item.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold text-ink">Workflow stages</h3>
              {trends.advising.workflowStatuses.length === 0 ? (
                <p className="text-sm text-muted">No recorded workflow stages.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {trends.advising.workflowStatuses.map((item) => (
                    <li
                      key={item.status}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{humanize(item.status)}</div>
                        <div className="text-xs text-muted tabular-nums">
                          Avg time: {formatDurationHours(item.averageHoursInStatus)}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-ink tabular-nums">
                        {item.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold text-ink">Blocking steps</h3>
              {trends.advising.blockingSteps.length === 0 ? (
                <p className="text-sm text-muted">No students currently blocked.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {trends.advising.blockingSteps.map((item) => (
                    <li
                      key={item.blockingStep}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0"
                    >
                      <span className="min-w-0 text-ink">{item.blockingStep}</span>
                      <span className={`${badge.warning} shrink-0 tabular-nums`}>{item.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
