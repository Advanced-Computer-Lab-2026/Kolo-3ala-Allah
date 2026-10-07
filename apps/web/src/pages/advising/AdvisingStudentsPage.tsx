import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { useAdvisingStudents } from "./queries";
import { humanize, formatInstant } from "../../shared/ui/labels";
import { glassPanel, pageSubtitle, pageTitle } from "../../shared/ui/styles";

export function AdvisingStudentsPage() {
  const account = useAccount();
  const canViewAdvisingStudents = account.data?.role === "advisor";
  const students = useAdvisingStudents(canViewAdvisingStudents);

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

      {students.isPending && <p className="w-full">Loading advising students…</p>}
      {students.isError && (
        <div className="w-full rounded-xl bg-red-50 p-4 text-red-700">{students.error.message}</div>
      )}

      {students.data && (
        <section className={`${glassPanel} overflow-hidden`}>
          <div className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink">All advising students</h2>
            <span className="text-xs font-semibold text-[#62666f]">
              {students.data.length === 1 ? "1 student" : `${students.data.length} students`}
            </span>
          </div>

          {students.data.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-[#62666f]">
              No advising students are available.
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
                        <div className="font-semibold text-ink">{student.fullName}</div>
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
