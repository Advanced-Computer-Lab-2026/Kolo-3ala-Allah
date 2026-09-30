import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { useAccount } from "./session";
import { Navigate } from "react-router";

function useRoster() {
  return useQuery({
    queryKey: ["roster"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/accounts/students");
      if (!data || !response.ok) throw new Error("Could not fetch the student roster.");
      return data;
    },
  });
}

export function RosterPage() {
  const account = useAccount();
  const roster = useRoster();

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

      {roster.isPending && <p className="w-full">Loading roster...</p>}
      {roster.isError && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl w-full">{roster.error.message}</div>
      )}

      {roster.data && (
        <div className="bg-white/60 rounded-2xl shadow-sm border border-white overflow-x-auto w-full">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/50 text-[#62666f] border-b border-white">
              <tr>
                <th className="py-3 px-4 font-semibold ">Student Name & Email</th>
                <th className="py-3 px-4 font-semibold ">ID & Type</th>
                <th className="py-3 px-4 font-semibold ">Program & Standing</th>
                <th className="py-3 px-4 font-semibold ">Advisor</th>
                <th className="py-3 px-4 font-semibold ">Workflow Status</th>
                <th className="py-3 px-4 font-semibold ">Blocking / Next Step</th>
                <th className="py-3 px-4 font-semibold ">Last Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white">
              {roster.data.map((student) => (
                <tr key={student.id} className="hover:bg-white/40 transition-colors">
                  <td className="py-4 px-4 ">
                    <div className="font-semibold text-ink">{student.fullName}</div>
                    <div className="text-xs text-[#62666f]">{student.email}</div>
                  </td>
                  <td className="py-4 px-4 ">
                    <div>{student.studentId || "Not assigned"}</div>
                    <div className="text-xs text-[#62666f] capitalize">
                      {student.studentType.replace("-", " ")}
                    </div>
                  </td>
                  <td className="py-4 px-4 ">
                    <div>{student.major || "Undeclared"}</div>
                    <div className="text-xs text-[#62666f]">
                      {student.currentSemester
                        ? `Semester ${student.currentSemester}`
                        : "No semester"}
                    </div>
                  </td>
                  <td className="py-4 px-4 ">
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
                  <td className="py-4 px-4 ">
                    <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-neutral-200 text-neutral-800 capitalize">
                      {student.schedule.status.replace(/-/g, " ")}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-ink ">
                    {student.schedule.blockingStep || (
                      <span className="text-neutral-400 italic">None</span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-[#62666f] text-xs ">
                    {student.schedule.updatedAt
                      ? new Date(student.schedule.updatedAt).toLocaleString()
                      : "Never"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
