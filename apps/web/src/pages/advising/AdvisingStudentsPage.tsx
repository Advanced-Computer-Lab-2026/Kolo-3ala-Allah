import { Navigate } from "react-router";
import { StudentDetailsDrawer } from "../accounts/components/StudentDetailsDrawer";
import { useEffect, useState } from "react";
import { useAccount } from "../accounts/session";
import { useAdvisingStudentFilterOptions, useAdvisingStudents } from "./queries";
import {
  advisorFilterChoices,
  hasAdvisingStudentFilters,
  type AdvisingStudentFilters,
} from "./advising-student-filters";
import { humanize, formatInstant } from "../../shared/ui/labels";
import { glassPanel, glassButton, fieldInput, filterGrid, pageTitle } from "../../shared/ui/styles";
import { Dialog } from "../../shared/ui/Dialog";

const filterSelect = fieldInput;
const filterLabel = "text-xs font-medium text-muted";

export function AdvisingStudentsPage() {
  const account = useAccount();
  const canViewAdvisingStudents = account.data?.role === "advisor";

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [filters, setFilters] = useState<AdvisingStudentFilters>({});

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchTerm]);

  const students = useAdvisingStudents(debouncedSearchTerm, filters, canViewAdvisingStudents);
  const filterOptions = useAdvisingStudentFilterOptions(canViewAdvisingStudents);
  const filtered = hasAdvisingStudentFilters(filters);
  const setFilter = <K extends keyof AdvisingStudentFilters>(
    key: K,
    value: AdvisingStudentFilters[K] | "",
  ) => setFilters((current) => ({ ...current, [key]: value || undefined }));

  if (!canViewAdvisingStudents) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      <header className="w-full">
        <h1 className={pageTitle}>Advising students</h1>
      </header>

      {/* Selected student's academic and advising details */}
      {selectedStudentId && (
        <Dialog
          labelledBy="drawerStudentName"
          onClose={() => setSelectedStudentId(null)}
          className="max-w-3xl"
          padding="compact"
        >
          <StudentDetailsDrawer
            studentId={selectedStudentId}
            onClose={() => setSelectedStudentId(null)}
            embedded
          />
        </Dialog>
      )}

      {/* Search bar */}
      <div className={`${glassPanel} flex items-center gap-3 p-4`}>
        <label className="sr-only" htmlFor="advising-student-search">
          Search advising students
        </label>

        <svg
          aria-hidden="true"
          className="size-5 shrink-0 text-muted"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="m15.5 15.5 4.2 4.2"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </svg>

        <input
          autoComplete="off"
          className={`${fieldInput} flex-1`}
          id="advising-student-search"
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search by student ID (e.g. 64-12345), full name, or GUC email"
          type="search"
          value={searchTerm}
        />

        {searchTerm && (
          <button
            aria-label="Clear student search"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-white hover:text-ink"
            onClick={() => setSearchTerm("")}
            type="button"
          >
            Clear
          </button>
        )}
      </div>

      {/* Filters */}
      <section aria-label="Filter advising students" className={`${glassPanel} space-y-3 p-4`}>
        <div className={filterGrid}>
          <div className="flex flex-col gap-1">
            <label className={filterLabel} htmlFor="advising-filter-advisor">
              Advisor
            </label>
            <select
              className={filterSelect}
              id="advising-filter-advisor"
              onChange={(event) => setFilter("assignedAdvisorId", event.target.value)}
              value={filters.assignedAdvisorId ?? ""}
            >
              <option value="">All Advisors</option>
              {advisorFilterChoices(filterOptions.data?.advisors ?? [], account.data?.id).map(
                (advisor) => (
                  <option key={advisor.value} value={advisor.value}>
                    {advisor.label}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={filterLabel} htmlFor="advising-filter-major">
              Major
            </label>
            <select
              className={filterSelect}
              id="advising-filter-major"
              onChange={(event) => setFilter("major", event.target.value)}
              value={filters.major ?? ""}
            >
              <option value="">All Majors</option>
              {filterOptions.data?.majors.map((major) => (
                <option key={major} value={major}>
                  {major}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={filterLabel} htmlFor="advising-filter-reason">
              Advising Reason
            </label>
            <select
              className={filterSelect}
              id="advising-filter-reason"
              onChange={(event) =>
                setFilter(
                  "advisingReason",
                  event.target.value as AdvisingStudentFilters["advisingReason"],
                )
              }
              value={filters.advisingReason ?? ""}
            >
              <option value="">All Reasons</option>
              {filterOptions.data?.advisingReasons.map((reason) => (
                <option key={reason} value={reason}>
                  {humanize(reason)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={filterLabel} htmlFor="advising-filter-status">
              Schedule Status
            </label>
            <select
              className={filterSelect}
              id="advising-filter-status"
              onChange={(event) =>
                setFilter(
                  "scheduleStatus",
                  event.target.value as AdvisingStudentFilters["scheduleStatus"],
                )
              }
              value={filters.scheduleStatus ?? ""}
            >
              <option value="">All Statuses</option>
              {filterOptions.data?.scheduleStatuses.map((status) => (
                <option key={status} value={status}>
                  {humanize(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={filterLabel} htmlFor="advising-filter-request">
              Pending Request Type
            </label>
            <select
              className={filterSelect}
              id="advising-filter-request"
              onChange={(event) =>
                setFilter(
                  "pendingRequestType",
                  event.target.value as AdvisingStudentFilters["pendingRequestType"],
                )
              }
              value={filters.pendingRequestType ?? ""}
            >
              <option value="">All Students</option>
              {filterOptions.data?.pendingRequestTypes.map((type) => (
                <option key={type} value={type}>
                  {humanize(type)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filterOptions.isError && (
          <p className="text-xs text-red-700" role="alert">
            {filterOptions.error.message}
          </p>
        )}

        {filtered && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span className="font-medium">Filters applied</span>
            <button className={glassButton} onClick={() => setFilters({})} type="button">
              Clear filters
            </button>
          </div>
        )}
      </section>

      {students.isPending && <p className="w-full">Loading advising students…</p>}

      {students.isError && (
        <div role="alert" className="w-full rounded-xl bg-red-50 p-4 text-red-700">
          {students.error.message}
          <button
            type="button"
            className="ml-3 font-semibold underline"
            onClick={() => students.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {students.data && (
        <section className={`${glassPanel} overflow-hidden`}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <h2 className="text-sm font-semibold text-ink">
              {debouncedSearchTerm
                ? "Search results"
                : filtered
                  ? "Filtered advising students"
                  : "All advising students"}
            </h2>

            <span className="text-xs font-semibold text-muted">
              {students.data.length === 1 ? "1 student" : `${students.data.length} students`}
            </span>
          </div>

          {students.data.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">
              {debouncedSearchTerm && filtered
                ? "No advising students match your search and the selected filters."
                : debouncedSearchTerm
                  ? "No advising students match your search."
                  : filtered
                    ? "No advising students match the selected filters."
                    : "No advising students are available."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-surface text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Student ID</th>
                    <th className="px-4 py-3 font-semibold">Advisor</th>
                    <th className="px-4 py-3 font-semibold">Workflow Status</th>
                    <th className="px-4 py-3 font-semibold">Blocking Step</th>
                    <th className="px-4 py-3 font-semibold">Last Update</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {students.data.map((student) => (
                    <tr key={student.id} className="hover:bg-surface">
                      <td className="px-4 py-4">
                        {/* Select student to open advising details */}
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(student.id)}
                          className="font-semibold text-ink hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17675f]"
                          aria-label={`View advising details for ${student.fullName}`}
                        >
                          {student.fullName}
                        </button>

                        <div className="text-xs text-muted">{student.email}</div>
                      </td>

                      <td className="px-4 py-4">
                        <span className="font-medium text-ink">
                          {student.studentId ?? "Not assigned"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        {student.assignedAdvisor ? (
                          <>
                            <div className="text-ink">{student.assignedAdvisor.fullName}</div>
                            <div className="text-xs text-muted">
                              {student.assignedAdvisor.email}
                            </div>
                          </>
                        ) : (
                          <span className="text-muted italic">Unassigned</span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-block rounded-full bg-neutral-200 px-2.5 py-1 text-xs font-bold text-neutral-800 capitalize">
                          {humanize(student.schedule.status)}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-ink">
                        {student.schedule.blockingStep || (
                          <span className="text-muted italic">None</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-xs text-muted">
                        {student.schedule.updatedAt
                          ? formatInstant(student.schedule.updatedAt)
                          : "Never"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
