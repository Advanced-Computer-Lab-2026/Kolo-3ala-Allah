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
    <>
      <div className="divide-y divide-line wrap-anywhere md:hidden">
        {students.map((student) => (
          <div
            key={student.id}
            className={`p-4 transition-colors duration-150 motion-reduce:transition-none ${selectedStudentId === student.id ? "bg-wash" : "bg-white"}`}
          >
            <button
              type="button"
              onClick={() => onSelect(student.id)}
              aria-pressed={selectedStudentId === student.id}
              aria-label={`View details for ${student.fullName}`}
              className="inline-flex min-h-11 items-center rounded text-left font-semibold text-secondary transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {student.fullName}
            </button>
            <p className="mt-1 text-sm text-muted">{student.email}</p>
            <p className="mt-1 text-sm text-muted">
              {student.studentId || "Not assigned"} · {student.major || "Undeclared"} ·{" "}
              {humanize(student.studentType)}
            </p>
            <p className="mt-1 text-sm text-muted">
              {student.currentSemester ? `Semester ${student.currentSemester}` : "No semester"} ·{" "}
              {student.academicStanding === "probation" ? "Probation" : "Good academic standing"} ·{" "}
              {humanize(student.accountStatus)}
            </p>
            <p className="mt-1 text-sm text-muted">
              Advisor: {student.assignedAdvisor?.fullName || "Unassigned"}
            </p>
            <p className="mt-1 text-sm text-ink">
              {humanize(student.schedule.status)} · Blocking step:{" "}
              {student.schedule.blockingStep || "None"}
            </p>
            <p className="mt-1 text-sm text-muted">
              Last update:{" "}
              {student.schedule.updatedAt ? formatInstant(student.schedule.updatedAt) : "Never"}
            </p>
          </div>
        ))}
      </div>
      <div
        role="region"
        aria-label="Student records table, scroll horizontally for more columns"
        tabIndex={0}
        className="hidden max-w-full overflow-x-auto overscroll-x-contain rounded-xl md:block"
      >
        <table className="w-full min-w-[1200px] table-fixed text-left text-sm [&_th]:align-top [&_td]:align-top [&_td]:wrap-anywhere">
          <colgroup>
            <col className="w-[20%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
            <col className="w-[17%]" />
            <col className="w-[15%]" />
            <col className="w-[10%]" />
            <col className="w-[12%]" />
          </colgroup>
          <thead className="bg-surface text-muted border-b border-line">
            <tr>
              <th className="py-3 px-4 font-semibold">Student Name & Email</th>
              <th className="py-3 px-4 font-semibold">ID & Type</th>
              <th className="py-3 px-4 font-semibold">Program & Standing</th>
              <th className="py-3 px-4 font-semibold">Advisor</th>
              <th className="py-3 px-4 font-semibold">Workflow Status</th>
              <th className="py-3 px-4 font-semibold">Blocking step</th>
              <th className="py-3 px-4 font-semibold">Last Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {students.map((student) => {
              const isSelected = selectedStudentId === student.id;
              return (
                <tr
                  key={student.id}
                  className={`transition-colors duration-150 motion-reduce:transition-none ${isSelected ? "bg-wash" : "hover:bg-surface"}`}
                >
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => onSelect(student.id)}
                      aria-pressed={isSelected}
                      aria-label={`View details for ${student.fullName}`}
                      className="block min-h-11 w-full rounded text-left text-secondary underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="flex min-h-6 items-center font-semibold">
                        {student.fullName}
                      </span>
                      <span className="mt-1 block text-sm font-normal text-muted no-underline">
                        {student.email}
                      </span>
                    </button>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex min-h-6 flex-wrap items-center gap-1.5">
                      <span className="font-medium text-ink">
                        {student.studentId || "Not assigned"}
                      </span>
                      {student.accountStatus === "inactive" ? (
                        <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-neutral-200 text-neutral-600 ">
                          Inactive
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800 ">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm text-muted">{humanize(student.studentType)}</div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex min-h-6 items-center font-medium">
                      {student.major || "Undeclared"}
                    </div>
                    <div className="mt-1 text-sm text-muted">
                      {student.currentSemester
                        ? `Semester ${student.currentSemester}`
                        : "No semester"}
                      {student.academicStanding === "probation" && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          Probation
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    {student.assignedAdvisor ? (
                      <>
                        <div className="flex min-h-6 items-center text-ink">
                          {student.assignedAdvisor.fullName}
                        </div>
                        <div className="mt-1 text-sm text-muted">
                          {student.assignedAdvisor.email}
                        </div>
                      </>
                    ) : (
                      <span className="flex min-h-6 items-center text-muted">Unassigned</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex min-h-6 items-center">
                      <span className="inline-block max-w-full px-2.5 py-0.5 rounded-lg text-xs leading-5 font-semibold bg-wash text-ink">
                        {humanize(student.schedule.status)}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-ink">
                    <div className="flex min-h-6 items-center">
                      {student.schedule.blockingStep || (
                        <span className="text-muted italic">None</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-muted text-sm">
                    <div className="flex min-h-6 items-center">
                      {student.schedule.updatedAt
                        ? formatInstant(student.schedule.updatedAt)
                        : "Never"}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
