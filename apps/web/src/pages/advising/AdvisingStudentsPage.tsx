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
import { glassPanel, pageSubtitle, pageTitle } from "../../shared/ui/styles";

const filterSelect =
  "w-full cursor-pointer rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-xs font-semibold text-ink outline-none transition focus:ring-2 focus:ring-[#0071e3]/20";
const filterLabel = "text-[11px] font-bold tracking-wider text-neutral-500 uppercase";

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
    <div className="w-full space-y-8">
      <header className="w-full">
        <h1 className={pageTitle}>Advising Students</h1>
        <p className={pageSubtitle}>
          Review all advising students, their assigned advisors, and current workflow blockers.
        </p>
      </header>

      {/* Selected student's academic and advising details */}
      {selectedStudentId && (
        <StudentDetailsDrawer
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
        />
      )}

      {/* Search bar */}
      <div className={`${glassPanel} flex items-center gap-3 p-4`}>
        <label className="sr-only" htmlFor="advising-student-search">
          Search advising students
        </label>

        <svg
          aria-hidden="true"
          className="size-5 shrink-0 text-[#62666f]"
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
          className="min-w-0 flex-1 rounded-xl border border-white/80 bg-white/70 px-4 py-3 text-sm text-ink shadow-inner placeholder:text-[#777b83] focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20"
          id="advising-student-search"
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search by student ID (e.g. 64-12345), full name, or GUC email"
          type="search"
          value={searchTerm}
        />

        {searchTerm && (
          <button
            aria-label="Clear student search"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-[#62666f] hover:bg-white/70 hover:text-ink"
            onClick={() => setSearchTerm("")}
            type="button"
          >
            Clear
          </button>
        )}
      </div>

      {/* Filters */}
      <section aria-label="Filter advising students" className={`${glassPanel} space-y-3 p-4`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3 text-xs text-[#62666f]">
            <span className="font-medium">Filters applied</span>
            <button
              className="cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-ink hover:bg-white/70"
              onClick={() => setFilters({})}
              type="button"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      {students.isPending && <p className="w-full">Loading advising students…</p>}

      {students.isError && (
        <div className="w-full rounded-xl bg-red-50 p-4 text-red-700">{students.error.message}</div>
      )}

      {students.data && (
        <section className={`${glassPanel} overflow-hidden`}>
          <div className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink">
              {debouncedSearchTerm
                ? "Search results"
                : filtered
                  ? "Filtered advising students"
                  : "All advising students"}
            </h2>

            <span className="text-xs font-semibold text-[#62666f]">
              {students.data.length === 1 ? "1 student" : `${students.data.length} students`}
            </span>
          </div>

          {students.data.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-[#62666f]">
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
                <thead className="border-b border-white bg-white/50 text-[#62666f]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Student ID</th>
                    <th className="px-4 py-3 font-semibold">Advisor</th>
                    <th className="px-4 py-3 font-semibold">Workflow Status</th>
                    <th className="px-4 py-3 font-semibold">Blocking Step</th>
                    <th className="px-4 py-3 font-semibold">Last Update</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white">
                  {students.data.map((student) => (
                    <tr key={student.id} className="hover:bg-white/40">
                      <td className="px-4 py-4">
                        {/* Select student to open advising details */}
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(student.id)}
                          className="font-semibold text-ink hover:text-blue-600 hover:underline cursor-pointer"
                          aria-label={`View advising details for ${student.fullName}`}
                        >
                          {student.fullName}
                        </button>

                        <div className="text-xs text-[#62666f]">{student.email}</div>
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
                            <div className="text-xs text-[#62666f]">
                              {student.assignedAdvisor.email}
                            </div>
                          </>
                        ) : (
                          <span className="text-neutral-400 italic">Unassigned</span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-block rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-bold text-neutral-800 capitalize">
                          {humanize(student.schedule.status)}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-ink">
                        {student.schedule.blockingStep || (
                          <span className="text-neutral-400 italic">None</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-xs text-[#62666f]">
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
