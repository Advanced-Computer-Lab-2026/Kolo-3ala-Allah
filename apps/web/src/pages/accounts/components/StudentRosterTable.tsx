import type { paths } from "../../../shared/api/schema";
import { humanize, formatInstant } from "../../../shared/ui/labels";
type Students =
  paths["/api/accounts/students"]["get"]["responses"][200]["content"]["application/json"];
export function StudentRosterTable({
  students,
  selectedStudentId,
  onSelect,
}: {
  students: Students;
  selectedStudentId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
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
        {students.map((student) => {
          const isSelected = selectedStudentId === student.id;
          return (
            <tr
              key={student.id}
              role="button"
              tabIndex={0}
              aria-selected={isSelected}
              onClick={() => onSelect(student.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(student.id);
                }
              }}
              className={`cursor-pointer transition-colors focus:outline-none focus:bg-white/80 ${
                isSelected ? "bg-white/90 ring-2 ring-black/10 shadow-xs" : "hover:bg-white/40"
              }`}
            >
              <td className="py-4 px-4">
                <div className="font-semibold text-ink">{student.fullName}</div>
                <div className="text-xs text-[#62666f]">{student.email}</div>
              </td>
              <td className="py-4 px-4">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-ink">
                    {student.studentId || "Not assigned"}
                  </span>
                  {student.accountStatus === "inactive" ? (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-neutral-200 text-neutral-600 uppercase">
                      Inactive
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#62666f] capitalize">
                  {humanize(student.studentType)}
                </div>
              </td>
              <td className="py-4 px-4">
                <div>{student.major || "Undeclared"}</div>
                <div className="text-xs text-[#62666f]">
                  {student.currentSemester ? `Semester ${student.currentSemester}` : "No semester"}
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
                    <div className="text-xs text-[#62666f]">{student.assignedAdvisor.email}</div>
                  </>
                ) : (
                  <span className="text-neutral-400 italic">Unassigned</span>
                )}
              </td>
              <td className="py-4 px-4">
                <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-neutral-200 text-neutral-800 capitalize">
                  {humanize(student.schedule.status)}
                </span>
              </td>
              <td className="py-4 px-4 text-ink">
                {student.schedule.blockingStep || (
                  <span className="text-neutral-400 italic">None</span>
                )}
              </td>
              <td className="py-4 px-4 text-[#62666f] text-xs">
                {student.schedule.updatedAt ? formatInstant(student.schedule.updatedAt) : "Never"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
