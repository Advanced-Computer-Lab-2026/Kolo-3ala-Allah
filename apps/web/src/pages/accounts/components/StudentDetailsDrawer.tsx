import {
  useAdvisorOptions,
  useAssignAdvisor,
  useSetAccountStatus,
  useStudentDetails,
} from "../queries";
import { useAdvisingStudentDetails, useMandatoryCourseCandidates } from "../../advising/queries";
import { glassPanel, glassButton, fieldInput, iconLean, spinner } from "../../../shared/ui/styles";
import { humanize, formatInstant } from "../../../shared/ui/labels";
import { CreditHourAllowance } from "./CreditHourAllowance";
import { Link } from "react-router";
import { useEffect, useState } from "react";
import { useAccount } from "../session";
import { notify } from "../../../shared/ui/messages";
import { StudentPreferencesCard } from "../../advising/components/StudentPreferencesCard";
import { canRequestExtraCreditHours, ExtraCreditHoursForm } from "./ExtraCreditHoursForm";
import { Icon } from "../../../shared/ui/Icon";
import { DialogClose } from "../../../shared/ui/Dialog";

export function enrollmentStatusLabel(status: "active" | "inactive" | null) {
  return status ?? "Not recorded";
}

export function StudentDetailsDrawer({
  studentId,
  onClose,
  embedded = false,
}: {
  studentId: string;
  onClose: () => void;
  embedded?: boolean;
}) {
  const account = useAccount();
  const isAdvisor = account.data?.role == "advisor";
  const accountDetails = useStudentDetails(isAdvisor ? null : studentId);
  const advisingDetails = useAdvisingStudentDetails(isAdvisor ? studentId : null);
  const details = isAdvisor ? advisingDetails : accountDetails;
  const statusMutation = useSetAccountStatus();
  const canAssignAdvisor =
    account.data?.role === "coordinator" && details.data?.studentType === "advising-student";
  const advisors = useAdvisorOptions(canAssignAdvisor);
  const assignMutation = useAssignAdvisor();
  const [selectedAdvisorId, setSelectedAdvisorId] = useState("");
  const student = details.data;
  const canManageStatus = account.data?.role === "administrator";
  const isActive = student?.accountStatus === "active";
  const canViewMandatoryCandidates =
    (account.data?.role === "advisor" || account.data?.role === "coordinator") &&
    student?.studentType === "advising-student";
  const mandatoryCandidates = useMandatoryCourseCandidates(
    canViewMandatoryCandidates ? studentId : null,
    Boolean(canViewMandatoryCandidates),
  );

  useEffect(() => setSelectedAdvisorId(""), [studentId]);

  const assignAdvisor = () => {
    if (!student || !selectedAdvisorId) return;
    assignMutation.mutate(
      { studentId: student.id, advisorId: selectedAdvisorId },
      {
        onSuccess: () => {
          setSelectedAdvisorId("");
          notify.success(`Advisor assignment updated for ${student.fullName}.`);
        },
        onError: (error) => notify.error(error.message),
      },
    );
  };

  return (
    <div
      id="drawerPanel"
      aria-busy={
        details.isPending ||
        (canAssignAdvisor && advisors.isPending) ||
        (canViewMandatoryCandidates && mandatoryCandidates.isPending)
      }
      className={`relative w-full min-w-0 space-y-3 wrap-anywhere ${embedded ? "" : `${glassPanel} p-4 sm:p-6`}`}
    >
      {student?.studentType === "advising-student" &&
        (account.data?.role === "coordinator" || account.data?.role === "administrator") && (
          <Link
            className="inline-flex min-h-11 items-center text-sm font-semibold text-secondary underline"
            to={`/schedule-history?studentUserId=${encodeURIComponent(student.id)}`}
          >
            View schedule activity history
          </Link>
        )}
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-white pb-3 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-white before:content-['']">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium text-muted">Selected student</p>
          <h3
            id="drawerStudentName"
            aria-live="polite"
            className="text-xl font-extrabold text-ink tracking-tight"
          >
            {student?.fullName ?? (details.isPending ? "Loading..." : "Student Details")}
          </h3>
          <div id="drawerStudentId" className="text-sm text-muted font-medium mt-0.5">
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
        {embedded ? (
          <DialogClose
            aria-label="Close details"
            title="Close details"
            className={`${glassButton} min-w-11 shrink-0 px-3`}
          >
            <Icon name="close" />
          </DialogClose>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            title="Close details"
            className={`${glassButton} min-w-11 shrink-0 px-3`}
          >
            <Icon name="close" />
          </button>
        )}
      </div>

      {details.isPending && (
        <div className="py-12 text-center text-sm text-muted font-medium">
          Loading student details...
        </div>
      )}

      {details.isError && (
        <div role="alert" className="bg-red-50 text-red-700 p-3 rounded-xl text-sm">
          {details.error.message}
        </div>
      )}

      {student && (
        <>
          <div className="flex flex-wrap gap-2">
            <Link
              className={glassButton}
              to={`/timetable?student=${encodeURIComponent(student.id)}`}
            >
              View weekly timetable
              <Icon name="arrow" className={iconLean} />
            </Link>
            {student.studentType === "advising-student" &&
              (account.data?.role === "advisor" || account.data?.role === "coordinator") && (
                <Link
                  className={glassButton}
                  to={`/transcript?student=${encodeURIComponent(student.id)}`}
                >
                  View transcript
                  <Icon name="arrow" className={iconLean} />
                </Link>
              )}
            {student.studentType === "advising-student" &&
              (account.data?.role === "advisor" || account.data?.role === "coordinator") && (
                <Link
                  className={glassButton}
                  to={`/academic-history?student=${encodeURIComponent(student.id)}`}
                >
                  View academic history
                  <Icon name="arrow" className={iconLean} />
                </Link>
              )}
            {student.studentType === "advising-student" &&
              (account.data?.role === "advisor" || account.data?.role === "coordinator") && (
                <Link
                  className={glassButton}
                  to={`/graduation-plan?student=${encodeURIComponent(student.id)}`}
                >
                  Graduation plan
                  <Icon name="arrow" className={iconLean} />
                </Link>
              )}
          </div>
          {canManageStatus && (
            <div className="flex flex-col gap-3 border-t border-line pt-3 ">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-ink">Account Access</div>
                  <div className="text-sm font-semibold text-ink">
                    {isActive
                      ? "Active accounts can sign in."
                      : "Inactive accounts cannot sign in."}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => statusMutation.mutate({ id: student.id, active: !isActive })}
                  disabled={statusMutation.isPending}
                  className={`${glassButton} shrink-0`}
                >
                  {statusMutation.isPending && <span aria-hidden="true" className={spinner} />}
                  {statusMutation.isPending ? "Saving..." : isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
              {statusMutation.isError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
                >
                  {statusMutation.error.message}
                </div>
              )}
            </div>
          )}
          <CreditHourAllowance allowance={student.creditHourAllowance} />

          {canViewMandatoryCandidates && (
            <section className="border-t border-line pt-3 ">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-ink">Mandatory Course Candidates</h4>
                  <p className="text-sm text-ink">
                    Failed and unattended courses that remain mandatory unless removed.
                  </p>
                </div>
                {mandatoryCandidates.data && (
                  <span className="rounded-full bg-neutral-200 px-2.5 py-1 text-xs font-bold text-neutral-800">
                    {mandatoryCandidates.data.candidates.length}
                  </span>
                )}
              </div>

              {mandatoryCandidates.isPending ? (
                <p className="text-sm text-muted">Loading candidates...</p>
              ) : mandatoryCandidates.isError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
                >
                  {mandatoryCandidates.error.message}
                </p>
              ) : mandatoryCandidates.data?.candidates.length ? (
                <div className="space-y-2">
                  {mandatoryCandidates.data.candidates.map((course) => (
                    <div key={course.courseCode} className="border-t border-line py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-ink">{course.courseCode}</div>
                          <div className="text-sm text-muted">
                            {course.courseName ?? "Catalogue details unavailable"}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-muted">Mandatory</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium text-muted">
                        {course.sourceStatuses.map((status) => (
                          <span key={status} className="">
                            {humanize(status)}
                          </span>
                        ))}
                        {course.creditHours != null && (
                          <span className="">{course.creditHours} hrs</span>
                        )}
                        {course.latestGrade && <span className="">Grade {course.latestGrade}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">
                  No failed or unattended courses are currently mandatory candidates.
                </p>
              )}
            </section>
          )}

          {canRequestExtraCreditHours(account.data?.role, student?.studentType) ? (
            <ExtraCreditHoursForm studentId={studentId} />
          ) : null}

          {canViewMandatoryCandidates && (
            <div className="space-y-3">
              <StudentPreferencesCard studentId={studentId} embedded />
              <Link
                to={`/timetable?student=${studentId}`}
                className={`${glassButton} w-full flex items-center justify-center gap-2`}
              >
                Inspect Draft Timetable
                <Icon name="arrow" className={iconLean} />
              </Link>
            </div>
          )}

          <section aria-label="Student record">
            <h4 className="mb-2 text-sm font-semibold text-ink">Student record</h4>
            <dl className="divide-y divide-line border-y border-line text-sm [&>div]:flex-col [&>div]:gap-1 [&_dd]:min-w-0 [&_dd]:text-left sm:[&>div]:flex-row sm:[&>div]:gap-4 sm:[&_dd]:text-right">
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Email</dt>
                <dd className="text-right font-medium">{student.email}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Student type</dt>
                <dd className="text-right font-medium">{humanize(student.studentType)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Academic standing</dt>
                <dd id="drawerTriggerReason" className="text-right font-medium text-ink">
                  {student.academicStanding === "probation"
                    ? `Academic Probation${student.gpa != null ? ` (GPA ${student.gpa.toFixed(2)})` : ""}`
                    : `Good Academic Standing${student.gpa != null ? ` (GPA ${student.gpa.toFixed(2)})` : ""}`}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Faculty</dt>
                <dd className="text-right font-medium">{student.faculty || "Not assigned"}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Assigned advisor</dt>
                <dd id="drawerAdvisor" className="text-right font-medium">
                  {student.assignedAdvisor ? (
                    <>
                      {student.assignedAdvisor.fullName}
                      <br />
                      <span className="font-normal text-muted">
                        {student.assignedAdvisor.email}
                      </span>
                    </>
                  ) : (
                    "Unassigned"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Workflow stage</dt>
                <dd id="drawerStatusBadge" className="text-right font-medium">
                  {humanize(student.schedule.status)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Blocking step</dt>
                <dd className="text-right font-medium">
                  {student.schedule.blockingStep || "None"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Study group</dt>
                <dd className="text-right font-medium">{student.studyGroup || "Not assigned"}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Account status</dt>
                <dd className="text-right font-medium">{humanize(student.accountStatus)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Enrollment status</dt>
                <dd className="text-right font-medium">
                  {enrollmentStatusLabel(student.enrollmentStatus)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">Last schedule update</dt>
                <dd className="text-right font-medium">
                  {student.schedule.updatedAt ? formatInstant(student.schedule.updatedAt) : "Never"}
                </dd>
              </div>
            </dl>
          </section>
          {canAssignAdvisor && (
            <div className="flex flex-col gap-3 border-t border-line pt-3 ">
              <div>
                <label
                  htmlFor="advisorAssignment"
                  className="mb-1 block text-sm font-semibold text-ink"
                >
                  Assign or reassign advisor
                </label>
                <p className="text-sm text-ink">
                  Choose an active advisor for this advising student.
                </p>
              </div>
              {advisors.isPending ? (
                <p className="text-sm text-muted">Loading advisors…</p>
              ) : advisors.isError ? (
                <p
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
                  role="alert"
                >
                  {advisors.error.message}
                </p>
              ) : (
                <>
                  <select
                    id="advisorAssignment"
                    aria-label="Select an advisor"
                    value={selectedAdvisorId}
                    onChange={(event) => setSelectedAdvisorId(event.target.value)}
                    disabled={assignMutation.isPending || advisors.data.length === 0}
                    className={fieldInput}
                  >
                    <option value="">
                      {advisors.data.length === 0
                        ? "No active advisors available"
                        : "Select an advisor"}
                    </option>
                    {advisors.data.map((advisor) => (
                      <option key={advisor.id} value={advisor.id}>
                        {advisor.fullName} · {advisor.email}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={`${glassButton} w-full disabled:cursor-not-allowed disabled:opacity-60`}
                    onClick={assignAdvisor}
                    disabled={
                      !selectedAdvisorId ||
                      selectedAdvisorId === student.assignedAdvisor?.id ||
                      assignMutation.isPending ||
                      advisors.data.length === 0
                    }
                  >
                    {assignMutation.isPending && <span aria-hidden="true" className={spinner} />}
                    {assignMutation.isPending
                      ? "Saving..."
                      : student.assignedAdvisor
                        ? "Reassign advisor"
                        : "Assign advisor"}
                  </button>
                </>
              )}
              {assignMutation.isError && (
                <p
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
                  role="alert"
                >
                  {assignMutation.error.message}
                </p>
              )}
            </div>
          )}

          {/* Advising Reasons / Triggers if present */}
          {student.advisingReasons && student.advisingReasons.length > 0 && (
            <div className="border-t border-line pt-3 text-sm">
              <div className="font-semibold text-ink mb-1.5">
                <span>Advising Triggers</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-muted text-sm">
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
