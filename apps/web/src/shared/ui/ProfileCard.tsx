import type { paths } from "../api/schema";
import { Link } from "react-router";
import { humanize } from "./labels";
import { glassPanel, textLink } from "./styles";

type Profile =
  paths["/api/accounts/profile"]["get"]["responses"][200]["content"]["application/json"];

export function ProfileCard({ profile, summary = false }: { profile: Profile; summary?: boolean }) {
  const { student } = profile;
  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="profile-name">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="min-w-0">
          <h2 id="profile-name" className="break-words text-lg font-semibold text-ink">
            {profile.fullName}
          </h2>
          <p className="mt-1 text-sm text-muted">{humanize(profile.role)}</p>
          {!summary && (
            <a
              className="mt-1 block break-all text-sm text-secondary underline underline-offset-4"
              href={`mailto:${profile.email}`}
            >
              {profile.email}
            </a>
          )}
        </div>
        {summary && (
          <Link to="/profile" className={textLink} aria-label="View full profile">
            View full profile
          </Link>
        )}
      </header>
      {student && (
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:text-sm [&_dd]:font-semibold [&_dt]:text-xs [&_dt]:text-muted">
          <div>
            <dt>Student ID</dt>
            <dd>{student.studentId ?? "Not recorded"}</dd>
          </div>
          {!summary && (
            <div>
              <dt>Student type</dt>
              <dd>{humanize(student.studentType)}</dd>
            </div>
          )}
          <div>
            <dt>Major</dt>
            <dd>{student.major ?? "Not declared"}</dd>
          </div>
          {!summary && (
            <div>
              <dt>Faculty</dt>
              <dd>{student.faculty ?? "Not recorded"}</dd>
            </div>
          )}
          <div>
            <dt>Current semester</dt>
            <dd>{student.currentSemester ?? "Not recorded"}</dd>
          </div>
          {!summary && (
            <div>
              <dt>Academic standing</dt>
              <dd>
                {student.academicStanding ? humanize(student.academicStanding) : "Not recorded"}
              </dd>
            </div>
          )}
          <div>
            <dt>Schedule status</dt>
            <dd>{humanize(student.schedule.status)}</dd>
          </div>
          {!summary && student.studentType === "advising-student" && (
            <div>
              <dt>Assigned advisor</dt>
              <dd>{student.assignedAdvisor?.fullName ?? "Not assigned yet"}</dd>
              {student.assignedAdvisor && (
                <a
                  className="mt-1 block break-all text-sm text-secondary underline underline-offset-4"
                  href={`mailto:${student.assignedAdvisor.email}`}
                >
                  {student.assignedAdvisor.email}
                </a>
              )}
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
