import { useRoster } from "./queries";
import { StudentDetailsDrawer } from "./components/StudentDetailsDrawer";
import { StudentRosterTable } from "./components/StudentRosterTable";
import { useState, useDeferredValue } from "react";
import { useAccount } from "./session";
import { Navigate } from "react-router";
import { Icon } from "../../shared/ui/Icon";
import { glassPanel } from "../../shared/ui/styles";

export function RosterPage() {
  const account = useAccount();
  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const canViewRoster =
    account.data?.role === "administrator" || account.data?.role === "coordinator";
  const roster = useRoster(deferredSearch, canViewRoster);

  if (!canViewRoster) {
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
