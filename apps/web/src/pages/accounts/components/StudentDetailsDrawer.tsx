import { useSetAccountStatus, useStudentDetails } from "../queries";
import { glassPanel, glassButton } from "../../../shared/ui/styles";
import { humanize, formatInstant } from "../../../shared/ui/labels";
import { CreditHourAllowance } from "./CreditHourAllowance";
import { Link } from "react-router";
import { useAccount } from "../session";

export function StudentDetailsDrawer({
  studentId,
  onClose,
}: {
  studentId: string;
  onClose: () => void;
}) {
  const account = useAccount();
  const details = useStudentDetails(studentId);
  const statusMutation = useSetAccountStatus();
  const student = details.data;
  const canManageStatus = account.data?.role === "administrator";
  const isActive = student?.accountStatus === "active";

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
          <Link className={glassButton} to={`/timetable?student=${encodeURIComponent(student.id)}`}>
            View weekly timetable
          </Link>
          {(account.data?.role === "advisor" || account.data?.role === "coordinator") && (
            <Link
              className={glassButton}
              to={`/transcript?student=${encodeURIComponent(student.id)}`}
            >
              View transcript
            </Link>
          )}
          {canManageStatus && (
            <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/55 p-3.5 shadow-inner">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#62666f]">
                    Account Access
                  </div>
                  <div className="text-xs font-semibold text-ink">
                    {isActive
                      ? "Active accounts can sign in."
                      : "Inactive accounts cannot sign in."}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => statusMutation.mutate({ id: student.id, active: !isActive })}
                  disabled={statusMutation.isPending}
                  className={`shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    isActive
                      ? "bg-red-50 text-red-700 hover:bg-red-100"
                      : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  } disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer`}
                >
                  {statusMutation.isPending ? "Saving..." : isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
              {statusMutation.isError && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {statusMutation.error.message}
                </div>
              )}
            </div>
          )}
          <CreditHourAllowance allowance={student.creditHourAllowance} />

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
                {humanize(student.schedule.status)}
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
              <span className="text-[#62666f] font-medium">Account Status:</span>
              <span
                className={`font-bold uppercase ${
                  student.accountStatus === "active" ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {student.accountStatus}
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
                {student.schedule.updatedAt ? formatInstant(student.schedule.updatedAt) : "Never"}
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
