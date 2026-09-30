import { useState, useDeferredValue } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { useAccount } from "./session";
import { Navigate } from "react-router";
import { Icon } from "../../shared/ui/Icon";
import { glassPanel } from "../../shared/ui/styles";

function useRoster(search?: string) {
  return useQuery({
    queryKey: ["roster", search],
    queryFn: async () => {
      const trimmed = search?.trim();
      const { data, response } = await apiClient.GET("/api/accounts/students", {
        params: {
          query: trimmed ? { search: trimmed } : {},
        },
      });
      if (!data || !response.ok) throw new Error("Could not fetch the student roster.");
      return data;
    },
  });
}

function useStudentDetails(id: string | null) {
  return useQuery({
    queryKey: ["student-details", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, response } = await apiClient.GET("/api/accounts/students/{id}", {
        params: {
          path: { id },
        },
      });
      if (!data || !response.ok) throw new Error("Could not fetch student details.");
      return data;
    },
    enabled: Boolean(id),
  });
}

function StudentDetailsDrawer({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const details = useStudentDetails(studentId);
  const student = details.data;

  return (
    <div
      id="drawerPanel"
      className={`${glassPanel} p-6 relative w-full space-y-5 animate-[message-enter_0.2s_ease-out]`}
    >
      {/* Header */}
      <div className="flex items-start justify-between pb-4 border-b border-black/5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-black animate-pulse" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#62666f]">
              Selected Record Audit
            </span>
          </div>
          <h3 id="drawerStudentName" className="text-xl font-extrabold text-ink tracking-tight">
            {student?.fullName ?? (details.isPending ? "Loading..." : "Student Details")}
          </h3>
          <div id="drawerStudentId" className="text-xs text-[#62666f] font-medium mt-0.5">
            {student ? (
              <>
                GUC ID: {student.studentId || "Unassigned"} • {student.major || "Undeclared"}
                {student.currentSemester ? ` Sem ${student.currentSemester}` : ""}
              </>
            ) : details.isPending ? (
              "Retrieving profile..."
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          title="Close details"
          className="w-8 h-8 rounded-xl bg-white border border-white/80 hover:bg-neutral-100 flex items-center justify-center text-neutral-600 transition shadow-xs cursor-pointer"
        >
          ✕
        </button>
      </div>

      {details.isPending && (
        <div className="py-12 text-center text-xs text-[#62666f] font-medium">
          Loading student details...
        </div>
      )}

      {details.isError && (
        <div className="bg-red-50 text-red-700 p-3 rounded-xl text-xs">{details.error.message}</div>
      )}

      {student && (
        <>
          {/* Calculated Credit Allowance (Apple Glass Metric Chip / Policy §8.2) */}
          <div className="p-4 rounded-2xl bg-white/70 border border-white/90 shadow-inner">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-[#62666f] uppercase tracking-wider">
                Calculated Allowance
              </span>
              <span className="px-2 py-0.5 rounded-full bg-black text-white text-[10px] font-bold">
                Policy §8.2
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-1">
              <span id="drawerHoursAllowance" className="text-3xl font-extrabold text-ink">
                {student.academicStanding === "probation" ? "18 hrs" : "24 hrs"}
              </span>
              <span className="text-xs text-[#62666f] font-medium">/ 24 base term</span>
            </div>
            <div className="text-[11px] text-[#62666f] font-mono bg-black/5 p-2 rounded-xl border border-white/60">
              {student.academicStanding === "probation"
                ? "Formula: 24 base × 0.75 ratio = 18 hrs Max"
                : "Formula: 24 base × 1.00 ratio = 24 hrs Max (Standard load)"}
            </div>
          </div>

          {/* Audit Attributes */}
          <div className="flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Academic Standing:</span>
              <span id="drawerTriggerReason" className="font-bold text-ink">
                {student.academicStanding === "probation"
                  ? `Academic Probation${student.gpa != null ? ` (GPA ${student.gpa.toFixed(2)})` : ""}`
                  : `Good Academic Standing${student.gpa != null ? ` (GPA ${student.gpa.toFixed(2)})` : ""}`}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Faculty:</span>
              <span className="font-bold text-ink">{student.faculty || "Not assigned"}</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Assigned Advisor:</span>
              <span id="drawerAdvisor" className="font-bold text-ink text-right">
                {student.assignedAdvisor ? (
                  <>
                    <div>{student.assignedAdvisor.fullName}</div>
                    <div className="text-[10px] font-normal text-[#62666f]">
                      {student.assignedAdvisor.email}
                    </div>
                  </>
                ) : (
                  <span className="italic text-neutral-400">Unassigned</span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Workflow Stage:</span>
              <span
                id="drawerStatusBadge"
                className="font-bold text-neutral-900 px-2.5 py-0.5 rounded-full bg-neutral-200 capitalize text-[11px]"
              >
                {student.schedule.status.replace(/-/g, " ")}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Blocking Step:</span>
              <span className="font-bold text-ink">
                {student.schedule.blockingStep || (
                  <span className="italic text-neutral-400">None</span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Study Group:</span>
              <span className="font-bold text-ink">
                {student.studyGroup || (
                  <span className="italic text-neutral-400">Not assigned</span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Enrollment Status:</span>
              <span className="font-bold uppercase text-ink">
                {student.enrollmentStatus || "Active"}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/40">
              <span className="text-[#62666f] font-medium">Last Schedule Update:</span>
              <span className="text-[11px] text-[#62666f]">
                {student.schedule.updatedAt
                  ? new Date(student.schedule.updatedAt).toLocaleString()
                  : "Never"}
              </span>
            </div>
          </div>

          {/* Advising Reasons / Triggers if present */}
          {student.advisingReasons && student.advisingReasons.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs">
              <div className="font-bold text-amber-900 mb-1.5 flex items-center gap-1.5">
                <span>Advising Triggers</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-amber-900 text-[11px]">
                {student.advisingReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function RosterPage() {
  const account = useAccount();
  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const roster = useRoster(deferredSearch);

  if (account.data?.role !== "administrator" && account.data?.role !== "coordinator") {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="w-full space-y-8">
      <header className="w-full">
        <h1 className="text-3xl font-extrabold tracking-tight">
          Student Advising & Workflow Roster
        </h1>
        <p className="text-sm text-[#62666f] mt-2">Coordinator & Administrator View</p>
      </header>

      {/* Search Toolbar */}
      <div className={`${glassPanel} p-5`}>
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
      </div>

      {roster.isPending && <p className="w-full">Loading roster...</p>}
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
              <div className="py-12 text-center text-sm text-[#62666f]">
                {search.trim() ? (
                  <>
                    No students found matching &ldquo;
                    <span className="font-semibold text-ink">{search.trim()}</span>&rdquo;.
                  </>
                ) : (
                  "No students enrolled."
                )}
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-white/50 text-[#62666f] border-b border-white">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Student Name & Email</th>
                    <th className="py-3 px-4 font-semibold">ID & Type</th>
                    <th className="py-3 px-4 font-semibold">Program & Standing</th>
                    <th className="py-3 px-4 font-semibold">Advisor</th>
                    <th className="py-3 px-4 font-semibold">Workflow Status</th>
                    <th className="py-3 px-4 font-semibold">Blocking / Next Step</th>
                    <th className="py-3 px-4 font-semibold">Last Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white">
                  {roster.data.map((student) => {
                    const isSelected = selectedStudentId === student.id;
                    return (
                      <tr
                        key={student.id}
                        role="button"
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => setSelectedStudentId(student.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedStudentId(student.id);
                          }
                        }}
                        className={`cursor-pointer transition-colors focus:outline-none focus:bg-white/80 ${
                          isSelected
                            ? "bg-white/90 ring-2 ring-black/10 shadow-xs"
                            : "hover:bg-white/40"
                        }`}
                      >
                        <td className="py-4 px-4">
                          <div className="font-semibold text-ink">{student.fullName}</div>
                          <div className="text-xs text-[#62666f]">{student.email}</div>
                        </td>
                        <td className="py-4 px-4">
                          <div>{student.studentId || "Not assigned"}</div>
                          <div className="text-xs text-[#62666f] capitalize">
                            {student.studentType.replace("-", " ")}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div>{student.major || "Undeclared"}</div>
                          <div className="text-xs text-[#62666f]">
                            {student.currentSemester
                              ? `Semester ${student.currentSemester}`
                              : "No semester"}
                            {student.academicStanding === "probation" && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                                Probation
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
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
                        <td className="py-4 px-4">
                          <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-neutral-200 text-neutral-800 capitalize">
                            {student.schedule.status.replace(/-/g, " ")}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-ink">
                          {student.schedule.blockingStep || (
                            <span className="text-neutral-400 italic">None</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-[#62666f] text-xs">
                          {student.schedule.updatedAt
                            ? new Date(student.schedule.updatedAt).toLocaleString()
                            : "Never"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
