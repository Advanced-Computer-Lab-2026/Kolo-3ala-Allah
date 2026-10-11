import { Link, useSearchParams } from "react-router";
import { useAccount } from "../accounts/session";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import {
  glassPanel,
  pageIntro,
  eyebrow,
  pageTitle,
  pageSubtitle,
  glassButton,
} from "../../shared/ui/styles";
import { humanize, formatInstant } from "../../shared/ui/labels";
import {
  useScheduleStudents,
  useWeeklySchedule,
  scheduleUnavailableMessages,
} from "../../shared/api/schedules";
import { ScheduleSummaryCard } from "./components/ScheduleSummaryCard";
import { WeeklyCalendar } from "./components/WeeklyCalendar";
import { ScheduleExportActions } from "./components/ScheduleExportActions";
import { StudentPreferencesCard } from "../advising/components/StudentPreferencesCard";

export function SchedulesPage() {
  const account = useAccount();
  const own = account.data?.role.endsWith("student") ?? false;
  const staff = Boolean(account.data) && !own;
  const canViewStudentPreferences =
    account.data?.role === "advisor" || account.data?.role === "coordinator";
  const [params, setParams] = useSearchParams();
  const studentId = staff ? params.get("student") : null;
  const students = useScheduleStudents(staff);
  const weekly = useWeeklySchedule(studentId, own);
  const result = weekly.data;
  const schedule = result?.schedule;
  const selectedStudent =
    staff && studentId ? students.data?.find((s) => s.id === studentId) : null;
  const isAdvisingStudent =
    selectedStudent?.studentType === "advising-student" ||
    result?.student.studentType === "advising-student";
  return (
    <div className="mx-auto w-full max-w-[1600px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>A clear view of your week</p>
          <h1 className={pageTitle}>Weekly timetable</h1>
          <p className={pageSubtitle}>
            {own
              ? "Your courses, sessions and days off in one place."
              : "View a student's current schedule and advising progress."}
          </p>
        </div>
        {account.data?.role === "normal-student" && (
          <Link className={glassButton} to="/requests">
            <Icon name="swap" />
            Explore whole-schedule swaps
          </Link>
        )}
        {staff && (
          <Link className={glassButton} to={account.data?.role === "advisor" ? "/" : "/roster"}>
            <Icon name="arrow" />
            {account.data?.role === "advisor" ? "Back to home" : "Back to students"}
          </Link>
        )}
      </div>
      {staff && (
        <section className={`${glassPanel} mb-6 p-5`} aria-label="Choose student">
          <label htmlFor="schedule-student" className="mb-2 block text-xs font-semibold">
            {account.data?.role === "advisor" ? "Advising student" : "Student"}
          </label>
          <select
            id="schedule-student"
            className="w-full max-w-xl rounded-xl border border-white bg-white/70 px-4 py-3 text-sm"
            value={studentId ?? ""}
            onChange={(event) =>
              setParams(event.target.value ? { student: event.target.value } : {})
            }
          >
            <option value="">Select a student</option>
            {students.data?.map((student) => (
              <option key={student.id} value={student.id}>
                {student.fullName} · {student.studentId ?? "ID not recorded"} ·{" "}
                {humanize(student.studentType)}
              </option>
            ))}
          </select>
          <QueryState
            pending={students.isPending}
            error={students.isError}
            retry={() => students.refetch()}
          />
          {students.data?.length === 0 && (
            <p className="mt-3 text-xs text-muted">No students are available.</p>
          )}
        </section>
      )}
      {staff && !studentId ? (
        <div className={`${glassPanel} flex items-center gap-3 p-6 text-sm text-muted`}>
          <Icon name="calendar" />
          Select a student to view their weekly schedule.
        </div>
      ) : (
        <>
          <QueryState
            pending={weekly.isPending}
            error={weekly.isError}
            retry={() => weekly.refetch()}
          />
          {weekly.isError && (
            <p role="alert" className="mb-4 text-sm text-muted">
              {weekly.error.message}
            </p>
          )}
          {result && <ScheduleSummaryCard result={result} />}
          {canViewStudentPreferences && studentId && isAdvisingStudent && (
            <StudentPreferencesCard studentId={studentId} className="mb-6" />
          )}
          {result && result.availability !== "available" && (
            <div role="status" className={`${glassPanel} p-6 text-sm text-muted`}>
              {scheduleUnavailableMessages[result.availability]}
            </div>
          )}
          {schedule && (
            <>
              {own && schedule.stage === "processed" && <ScheduleExportActions />}
              {schedule.stage === "review-ready" && (
                <p className="mb-4 text-xs text-muted">
                  This completed schedule is ready for student review and is not yet final.
                  {own && " Download and printing become available after processing."}
                </p>
              )}
              {staff && schedule.blockingIssues.length > 0 && (
                <section
                  className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-5"
                  aria-label="Schedule validation issues"
                >
                  <h2 className="text-sm font-semibold text-amber-950">Draft requires attention</h2>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900">
                    {schedule.blockingIssues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </section>
              )}
              <WeeklyCalendar sessions={schedule.sessions} />
              <p className="mt-4 text-[11px] text-muted">
                Read-only schedule · Updated {formatInstant(schedule.updatedAt)}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
