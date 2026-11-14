import { Link, Navigate, useSearchParams } from "react-router";
import { useAccount } from "../accounts/session";
import { glassButton, glassPanel, pageTitle } from "../../shared/ui/styles";
import { humanize } from "../../shared/ui/labels";
import { useAcademicHistory } from "./queries";

function CourseTable({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={`${glassPanel} overflow-hidden`}>
      <h2 className="border-b border-line px-5 py-4 text-base font-bold text-ink">{title}</h2>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

export function AcademicHistoryPage() {
  const account = useAccount();
  const [params] = useSearchParams();
  const selectedStudentId = params.get("student");
  const role = account.data?.role;
  const historyStudentId =
    role === "advising-student" ? (account.data?.id ?? null) : selectedStudentId?.trim() || null;
  const history = useAcademicHistory(historyStudentId);

  if (account.data && !["advising-student", "advisor", "coordinator"].includes(account.data.role)) {
    return <Navigate to="/" replace />;
  }
  if (role !== "advising-student" && !selectedStudentId) {
    return <Navigate to={role === "advisor" ? "/advising" : "/roster"} replace />;
  }

  if (history.isPending) return <p className="mx-auto max-w-7xl">Loading academic history…</p>;
  if (history.isError || !history.data) {
    return (
      <div className="mx-auto max-w-7xl rounded-xl bg-red-50 p-5 text-sm font-medium text-red-700">
        {history.error?.message ?? "Academic history is unavailable."}
        <button
          type="button"
          className="ml-3 font-semibold underline"
          onClick={() => history.refetch()}
        >
          Retry
        </button>
      </div>
    );
  }

  const { student, completedCourses, currentCourses, remainingCourses } = history.data;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={pageTitle}>Academic history</h1>
        {(role === "advisor" || role === "coordinator") && (
          <Link
            className={glassButton}
            to={`/graduation-plan?student=${encodeURIComponent(student.id)}`}
          >
            Graduation plan
          </Link>
        )}
      </div>

      <section className={`${glassPanel} grid gap-5 p-6 md:grid-cols-[1.5fr_repeat(4,1fr)]`}>
        <div>
          <h2 className="text-xl font-bold text-ink">{student.fullName}</h2>
          <p className="mt-1 text-sm text-muted">GUC ID: {student.studentId}</p>
          <p className="mt-3 text-sm text-muted">
            Advisor:{" "}
            <span className="font-semibold text-ink">
              {student.advisor?.fullName ?? "Unassigned"}
            </span>
            {student.advisor && ` · ${student.advisor.email}`}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Major</p>
          <p className="mt-1 font-semibold text-ink">{student.major ?? "Undeclared"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">GPA</p>
          <p className="mt-1 font-semibold text-ink">{student.gpa?.toFixed(2) ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Completed hours</p>
          <p className="mt-1 font-semibold text-ink">{student.completedHours}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Current semester</p>
          <p className="mt-1 font-semibold text-ink">Semester {student.currentSemester}</p>
        </div>
      </section>

      <CourseTable title="Completed courses">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs font-medium text-muted">
            <tr>
              <th className="px-5 py-3">Course</th>
              <th className="px-5 py-3">Credit hours</th>
              <th className="px-5 py-3">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {completedCourses.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-7 text-muted">
                  No completed courses have been recorded.
                </td>
              </tr>
            ) : (
              completedCourses.map((course) => (
                <tr key={course.code}>
                  <td className="px-5 py-3">
                    <strong className="text-ink">{course.code}</strong>
                    <span className="block text-sm text-muted">{course.name}</span>
                  </td>
                  <td className="px-5 py-3">{course.creditHours ?? "—"}</td>
                  <td className="px-5 py-3 font-bold text-ink">{course.grade}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CourseTable>

      <CourseTable title="Current courses">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs font-medium text-muted">
            <tr>
              <th className="px-5 py-3">Course</th>
              <th className="px-5 py-3">Credit hours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {currentCourses.length === 0 ? (
              <tr>
                <td colSpan={2} className="px-5 py-7 text-muted">
                  No current courses are assigned.
                </td>
              </tr>
            ) : (
              currentCourses.map((course) => (
                <tr key={course.code}>
                  <td className="px-5 py-3">
                    <strong className="text-ink">{course.code}</strong>
                    <span className="block text-sm text-muted">{course.name}</span>
                  </td>
                  <td className="px-5 py-3">{course.creditHours ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CourseTable>

      <CourseTable title="Remaining courses">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs font-medium text-muted">
            <tr>
              <th className="px-5 py-3">Course</th>
              <th className="px-5 py-3">Credit hours</th>
              <th className="px-5 py-3">Prerequisites</th>
              <th className="px-5 py-3">Offering season</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {remainingCourses.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-7 text-muted">
                  No remaining courses were found for this major.
                </td>
              </tr>
            ) : (
              remainingCourses.map((course) => (
                <tr key={course.code}>
                  <td className="px-5 py-3">
                    <strong className="text-ink">{course.code}</strong>
                    <span className="block text-sm text-muted">{course.name}</span>
                  </td>
                  <td className="px-5 py-3">{course.creditHours ?? "—"}</td>
                  <td className="px-5 py-3">
                    {course.prerequisites.length ? course.prerequisites.join(", ") : "None"}
                  </td>
                  <td className="px-5 py-3">{course.offeringSeasons.map(humanize).join(", ")}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CourseTable>
    </div>
  );
}
