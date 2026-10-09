import { useRoster, type RosterFilterParams } from "./queries";
import { StudentDetailsDrawer } from "./components/StudentDetailsDrawer";
import { StudentRosterTable } from "./components/StudentRosterTable";
import { useState, useDeferredValue, useEffect } from "react";
import { useAccount } from "./session";
import { Navigate } from "react-router";
import { Icon } from "../../shared/ui/Icon";
import { glassPanel, pageTitle, pageSubtitle } from "../../shared/ui/styles";

export function RosterPage() {
  const account = useAccount();
  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  // REQ-8 filter states
  const [studentType, setStudentType] = useState<string>("all");
  const [assignedAdvisor, setAssignedAdvisor] = useState<string>("all");
  const [major, setMajor] = useState<string>("all");
  const [currentSemester, setCurrentSemester] = useState<string>("all");
  const [academicStanding, setAcademicStanding] = useState<string>("all");
  const [workflowStatus, setWorkflowStatus] = useState<string>("all");
  const [blockingStep, setBlockingStep] = useState<string>("all");
  const [accountStatus, setAccountStatus] = useState<string>("all");

  // Keep track of all known options across filtered responses
  const [knownAdvisors, setKnownAdvisors] = useState<Map<string, string>>(new Map());
  const [knownMajors, setKnownMajors] = useState<Set<string>>(new Set(["CS", "DMET", "IET"]));
  const [knownBlockingSteps, setKnownBlockingSteps] = useState<Set<string>>(new Set());

  const deferredSearch = useDeferredValue(search);
  const canViewRoster =
    account.data?.role === "administrator" ||
    account.data?.role === "coordinator" ||
    account.data?.role === "advisor";

  const filters: RosterFilterParams = {
    search: deferredSearch || undefined,
    studentType:
      account.data?.role === "advisor"
        ? "advising-student"
        : studentType !== "all"
          ? (studentType as "normal-student" | "advising-student")
          : undefined,
    assignedAdvisor: assignedAdvisor !== "all" ? assignedAdvisor : undefined,
    major: major !== "all" ? major : undefined,
    currentSemester: currentSemester !== "all" ? Number(currentSemester) : undefined,
    academicStanding:
      academicStanding !== "all"
        ? (academicStanding as "good-academic-standing" | "probation")
        : undefined,
    workflowStatus: workflowStatus !== "all" ? workflowStatus : undefined,
    blockingStep: blockingStep !== "all" ? blockingStep : undefined,
    accountStatus: accountStatus !== "all" ? (accountStatus as "active" | "inactive") : undefined,
  };

  const roster = useRoster(filters, canViewRoster);

  useEffect(() => {
    if (!roster.data) return;
    setKnownAdvisors((prev) => {
      const next = new Map(prev);
      for (const s of roster.data!) {
        if (s.assignedAdvisor) {
          next.set(s.assignedAdvisor.id, s.assignedAdvisor.fullName);
        }
      }
      return next;
    });
    setKnownMajors((prev) => {
      const next = new Set(prev);
      for (const s of roster.data!) {
        if (s.major) next.add(s.major);
      }
      return next;
    });
    setKnownBlockingSteps((prev) => {
      const next = new Set(prev);
      for (const s of roster.data!) {
        if (s.schedule.blockingStep) next.add(s.schedule.blockingStep);
      }
      return next;
    });
  }, [roster.data]);

  const hasActiveFilters =
    search.trim() !== "" ||
    studentType !== "all" ||
    assignedAdvisor !== "all" ||
    major !== "all" ||
    currentSemester !== "all" ||
    academicStanding !== "all" ||
    workflowStatus !== "all" ||
    blockingStep !== "all" ||
    accountStatus !== "all";

  const clearAllFilters = () => {
    setSearch("");
    setStudentType("all");
    setAssignedAdvisor("all");
    setMajor("all");
    setCurrentSemester("all");
    setAcademicStanding("all");
    setWorkflowStatus("all");
    setBlockingStep("all");
    setAccountStatus("all");
  };

  if (!canViewRoster) {
    return <Navigate to="/" replace />;
  }

  const selectStyle =
    "w-full rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-xs font-semibold text-ink outline-none focus:ring-2 focus:ring-black/10 transition cursor-pointer";
  const labelStyle = "text-[11px] font-bold text-neutral-500 uppercase tracking-wider";

  return (
    <div className="w-full space-y-8">
      <header className="w-full">
        <h1 className={pageTitle}>Students</h1>
        <p className={pageSubtitle}>View student profiles, advising and schedule progress.</p>
      </header>

      {/* Filter and Search Panel */}
      <div className={`${glassPanel} p-5 space-y-4`}>
        {/* Search Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 flex items-center">
            <span className="pointer-events-none absolute left-3.5 text-neutral-400">
              <Icon name="search" />
            </span>
            <input
              id="studentFilterInput"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student ID (e.g. 64-18492), full name, or GUC email..."
              aria-label="Search students by ID, name, or email"
              className="w-full rounded-2xl border border-white/80 bg-white/70 py-2.5 pr-10 pl-11 text-xs font-semibold text-ink shadow-inner placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-black/10 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3.5 text-xs text-neutral-400 hover:text-ink cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
          {roster.data && (
            <div className="text-xs font-semibold text-[#62666f] shrink-0">
              {roster.data.length === 1 ? "1 student" : `${roster.data.length} students`}
            </div>
          )}
        </div>

        {/* REQ-8 Dropdowns Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-3 pt-4 border-t border-black/5">
          {/* 1. Student Type */}
          {account.data?.role !== "advisor" && (
            <div className="flex flex-col gap-1">
              <label htmlFor="filterStudentType" className={labelStyle}>
                Student Type
              </label>
              <select
                id="filterStudentType"
                aria-label="Filter by student type"
                value={studentType}
                onChange={(e) => setStudentType(e.target.value)}
                className={selectStyle}
              >
                <option value="all">All Types</option>
                <option value="normal-student">Normal Student</option>
                <option value="advising-student">Advising Student</option>
              </select>
            </div>
          )}

          {/* 2. Assigned Advisor */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterAssignedAdvisor" className={labelStyle}>
              Advisor
            </label>
            <select
              id="filterAssignedAdvisor"
              aria-label="Filter by assigned advisor"
              value={assignedAdvisor}
              onChange={(e) => setAssignedAdvisor(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Advisors</option>
              <option value="unassigned">Unassigned</option>
              <option value="assigned">Assigned</option>
              {Array.from(knownAdvisors.entries()).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Major */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterMajor" className={labelStyle}>
              Major
            </label>
            <select
              id="filterMajor"
              aria-label="Filter by major"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Majors</option>
              {Array.from(knownMajors).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Current Semester */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterSemester" className={labelStyle}>
              Semester
            </label>
            <select
              id="filterSemester"
              aria-label="Filter by current semester"
              value={currentSemester}
              onChange={(e) => setCurrentSemester(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
                <option key={sem} value={String(sem)}>
                  Semester {sem}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Academic Standing */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterAcademicStanding" className={labelStyle}>
              Standing
            </label>
            <select
              id="filterAcademicStanding"
              aria-label="Filter by academic standing"
              value={academicStanding}
              onChange={(e) => setAcademicStanding(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Standings</option>
              <option value="good-academic-standing">Good Standing</option>
              <option value="probation">Academic Probation</option>
            </select>
          </div>

          {/* 6. Workflow Status */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterWorkflowStatus" className={labelStyle}>
              Workflow
            </label>
            <select
              id="filterWorkflowStatus"
              aria-label="Filter by workflow status"
              value={workflowStatus}
              onChange={(e) => setWorkflowStatus(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Stages</option>
              {account.data?.role !== "advisor" && (
                <optgroup label="Normal Student">
                  <option value="schedule-assigned">Schedule Assigned</option>
                  <option value="swap-request-open">Swap Request Open</option>
                  <option value="swap-completed">Swap Completed</option>
                  <option value="swap-withdrawn">Swap Withdrawn</option>
                  <option value="swap-expired">Swap Expired</option>
                </optgroup>
              )}
              <optgroup label="Advising Student">
                <option value="not-started">Not Started</option>
                <option value="draft">Draft</option>
                <option value="ready-for-student-review">Ready for Review</option>
                <option value="change-request-pending">Change Request Pending</option>
                <option value="pending-approval">Pending Approval</option>
                <option value="awaiting-payment-choice">Awaiting Payment Choice</option>
                <option value="deferred-to-next-installment">Deferred Installment</option>
                <option value="ready-to-process">Ready to Process</option>
                <option value="processed">Processed</option>
                <option value="reopened">Reopened</option>
              </optgroup>
            </select>
          </div>

          {/* 7. Blocking Step */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterBlockingStep" className={labelStyle}>
              Blocking Step
            </label>
            <select
              id="filterBlockingStep"
              aria-label="Filter by blocking step"
              value={blockingStep}
              onChange={(e) => setBlockingStep(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Steps</option>
              <option value="none">No Blocking Step</option>
              <option value="blocked">Has Blocking Step</option>
              {Array.from(knownBlockingSteps).map((step) => (
                <option key={step} value={step}>
                  {step}
                </option>
              ))}
            </select>
          </div>

          {/* 8. Account Status */}
          <div className="flex flex-col gap-1">
            <label htmlFor="filterAccountStatus" className={labelStyle}>
              Account Status
            </label>
            <select
              id="filterAccountStatus"
              aria-label="Filter by account status"
              value={accountStatus}
              onChange={(e) => setAccountStatus(e.target.value)}
              className={selectStyle}
            >
              <option value="all">All Accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Active Filters Reset Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-[#62666f] border-t border-black/5">
            <div className="flex items-center gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              <span>Active filters applied</span>
            </div>
            <button
              type="button"
              id="clearFiltersButton"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-ink hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>✕ Reset all filters</span>
            </button>
          </div>
        )}
      </div>

      {roster.isPending && <p className="w-full">Loading students…</p>}
      {roster.isError && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl w-full">{roster.error.message}</div>
      )}

      {roster.data && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* Main Table Panel */}
          <div
            className={`w-full overflow-x-auto bg-white/60 rounded-2xl shadow-sm border border-white ${
              selectedStudentId ? "xl:col-span-8" : "xl:col-span-12"
            }`}
          >
            {roster.data.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#62666f] space-y-3">
                <p>
                  {hasActiveFilters ? (
                    <>No students found matching your search or filter criteria.</>
                  ) : (
                    "No students enrolled."
                  )}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ink text-white text-xs font-semibold hover:bg-ink/80 transition cursor-pointer"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <StudentRosterTable
                students={roster.data}
                selectedStudentId={selectedStudentId}
                onSelect={setSelectedStudentId}
              />
            )}
          </div>

          {/* Right Inspector Drawer Panel */}
          {selectedStudentId && (
            <div className="xl:col-span-4 sticky top-6">
              <StudentDetailsDrawer
                studentId={selectedStudentId}
                onClose={() => setSelectedStudentId(null)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
