import { Link } from "react-router";
import type { paths } from "../../../shared/api/schema";
import { Icon } from "../../../shared/ui/Icon";
import { humanize } from "../../../shared/ui/labels";
import { textLink } from "../../../shared/ui/styles";

type Student = NonNullable<
  paths["/api/accounts/profile"]["get"]["responses"][200]["content"]["application/json"]["student"]
>;

/**
 * The student's record facts in one compact line. Name and role are already in the
 * account section of the shell, so they are not repeated here.
 */
export function StudentRecord({ student }: { student: Student }) {
  const facts = [
    { label: "Student ID", value: student.studentId ?? "Not recorded" },
    { label: "Major", value: student.major ?? "Not declared" },
    { label: "Semester", value: student.currentSemester ?? "Not recorded" },
    { label: "Schedule status", value: humanize(student.schedule.status) },
  ];
  return (
    <section
      aria-label="Student record"
      className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-y border-line py-3"
    >
      <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:flex-wrap">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0">
            <dt className="text-xs text-muted">{fact.label}</dt>
            <dd className="mt-0.5 text-sm font-semibold break-words text-ink">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <Link to="/profile" className={textLink}>
        Full profile <Icon name="arrow" />
      </Link>
    </section>
  );
}
