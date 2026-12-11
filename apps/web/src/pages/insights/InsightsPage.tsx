import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { StudentDetailsDrawer } from "../accounts/components/StudentDetailsDrawer";
import { Dialog } from "../../shared/ui/Dialog";
import { humanize } from "../../shared/ui/labels";
import {
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  pageTitle,
  spinner,
} from "../../shared/ui/styles";
import { useInsightsTrends, type InsightsFilters, type InsightsTrendsResponse } from "./queries";
import { ExpandableSummaryList } from "./components/ExpandableSummaryList";
import { GroupAnalysisPanel } from "./components/GroupAnalysisPanel";
import { TrendsCharts } from "./components/TrendsCharts";

const STAFF_ROLES = new Set(["advisor", "coordinator", "administrator"]);

type KnownTermOption = InsightsTrendsResponse["filterOptions"]["terms"][number];

export function InsightsPage() {
  const account = useAccount();
  const role = account.data?.role;
  const isStaff = Boolean(role && STAFF_ROLES.has(role));

  const [major, setMajor] = useState("");
  const [semester, setSemester] = useState("");
  const [studentType, setStudentType] = useState<"" | "normal-student" | "advising-student">("");
  const [academicTermId, setAcademicTermId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [knownMajors, setKnownMajors] = useState<string[]>([]);
  const [knownSemesters, setKnownSemesters] = useState<number[]>([]);
  const [knownTerms, setKnownTerms] = useState<KnownTermOption[]>([]);

  const filters: InsightsFilters = {
    ...(major ? { major } : {}),
    ...(semester ? { semester: Number(semester) } : {}),
    ...(studentType ? { studentType } : {}),
    ...(academicTermId ? { academicTermId } : {}),
  };

  const trends = useInsightsTrends(filters, isStaff);

  useEffect(() => {
    const options = trends.data?.filterOptions;
    if (!options) return;
    setKnownMajors((prev) => Array.from(new Set([...prev, ...options.majors])).sort());
    setKnownSemesters((prev) =>
      Array.from(new Set([...prev, ...options.semesters])).sort((a, b) => a - b),
    );
    setKnownTerms((prev) => {
      const byId = new Map<string, KnownTermOption>();
      for (const term of prev) byId.set(term.id, term);
      for (const term of options.terms) byId.set(term.id, term);
      return Array.from(byId.values());
    });
  }, [trends.data]);

  if (account.data && !isStaff) {
    return <Navigate to="/" replace />;
  }

  const hasActiveFilters = Boolean(major || semester || studentType || academicTermId);

  const clearFilters = () => {
    setMajor("");
    setSemester("");
    setStudentType("");
    setAcademicTermId("");
  };

  const scope = trends.data?.scope;
  const studentTypeOptions = trends.data?.filterOptions.studentTypes ?? [
    "normal-student",
    "advising-student",
  ];

  return (
    <div className="w-full min-w-0 space-y-6">
      <header className="space-y-3">
        <h1 className={pageTitle}>Academic insights</h1>

        {scope && (
          <dl
            aria-label="Active scope summary"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-glass"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <dt className="text-muted">Scope:</dt>
              <dd className="font-semibold text-ink">{scope.label}</dd>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <dt className="text-muted">Students included:</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {scope.studentCount === scope.totalScopeStudentCount
                  ? `${scope.studentCount} ${scope.studentCount === 1 ? "student" : "students"}`
                  : `${scope.studentCount} of ${scope.totalScopeStudentCount} students`}
              </dd>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <dt className="text-muted">Terms covered:</dt>
              <dd className="font-semibold text-ink">
                {scope.termCount === 0
                  ? "No recorded terms"
                  : `${scope.termCount} ${scope.termCount === 1 ? "term" : "terms"} (${scope.termsCovered
                      .map((term) => term.name)
                      .join(", ")})`}
              </dd>
            </div>
          </dl>
        )}
      </header>

      {/* Responsive filter bar */}
      <section aria-label="Filter insights" className={`${glassPanel} p-4 space-y-3`}>
        <div className={filterGrid}>
          <div className="flex flex-col gap-1">
            <label htmlFor="insights-filter-major" className="text-xs font-medium text-muted">
              Major
            </label>
            <select
              id="insights-filter-major"
              value={major}
              onChange={(event) => setMajor(event.target.value)}
              className={fieldInput}
            >
              <option value="">All majors</option>
              {knownMajors.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="insights-filter-semester" className="text-xs font-medium text-muted">
              Semester
            </label>
            <select
              id="insights-filter-semester"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              className={fieldInput}
            >
              <option value="">All semesters</option>
              {(knownSemesters.length > 0 ? knownSemesters : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map(
                (sem) => (
                  <option key={sem} value={String(sem)}>
                    Semester {sem}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="insights-filter-student-type"
              className="text-xs font-medium text-muted"
            >
              Student type
            </label>
            <select
              id="insights-filter-student-type"
              value={studentType}
              onChange={(event) =>
                setStudentType(event.target.value as "" | "normal-student" | "advising-student")
              }
              className={fieldInput}
            >
              <option value="">All student types</option>
              {studentTypeOptions.map((type) => (
                <option key={type} value={type}>
                  {humanize(type)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="insights-filter-term" className="text-xs font-medium text-muted">
              Academic term
            </label>
            <select
              id="insights-filter-term"
              value={academicTermId}
              onChange={(event) => setAcademicTermId(event.target.value)}
              className={fieldInput}
            >
              <option value="">All covered terms</option>
              {knownTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name} ({term.academicYear})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p role="status" aria-live="polite" className="text-xs text-muted">
            {trends.isFetching
              ? "Updating insights…"
              : "Filters narrow your access scope; they never widen it."}
          </p>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className={glassButton}
          >
            Clear filters
          </button>
        </div>
      </section>

      {trends.isPending && (
        <p role="status" className="flex items-center gap-2 py-8 text-sm text-muted">
          <span aria-hidden="true" className={spinner} />
          Loading academic insights…
        </p>
      )}

      {trends.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <span>{trends.error.message}</span>
          <button type="button" className={glassButton} onClick={() => void trends.refetch()}>
            Retry
          </button>
        </div>
      )}

      {trends.data && (
        <div className="space-y-6" aria-busy={trends.isFetching}>
          <ExpandableSummaryList
            summaries={trends.data.summaries}
            filters={filters}
            onSelectStudent={setSelectedStudentId}
          />

          <GroupAnalysisPanel filters={filters} studentCount={trends.data.scope.studentCount} />

          <TrendsCharts trends={trends.data} />
        </div>
      )}

      {selectedStudentId && (
        <Dialog
          labelledBy="drawerStudentName"
          onClose={() => setSelectedStudentId(null)}
          className="max-w-xl"
          placement="drawer"
        >
          <StudentDetailsDrawer
            studentId={selectedStudentId}
            onClose={() => setSelectedStudentId(null)}
            embedded
          />
        </Dialog>
      )}
    </div>
  );
}
