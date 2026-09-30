import type { paths } from "../api/schema";
import { Link } from "react-router";
import { humanize } from "./labels";
import { Icon } from "./Icon";

type Profile =
  paths["/api/accounts/profile"]["get"]["responses"][200]["content"]["application/json"];
export function ProfileCard({ profile, summary = false }: { profile: Profile; summary?: boolean }) {
  const { student } = profile;
  const initials = profile.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <section
      className={`glass profile-card${summary ? " profile-card--summary" : ""}`}
      aria-labelledby="profile-name"
    >
      {summary && (
        <Link
          to="/profile"
          className="profile-page-link"
          aria-label="View full profile"
          title="View full profile"
        >
          <Icon name="expand" />
        </Link>
      )}
      <div className="profile-heading">
        <div className="profile-avatar" aria-hidden="true">
          {initials}
        </div>
        <div className="profile-identity">
          <p className="eyebrow">Your profile</p>
          <h2 id="profile-name">{profile.fullName}</h2>
          {summary ? (
            <span className="role-pill">{humanize(profile.role)}</span>
          ) : (
            <a className="profile-email" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          )}
        </div>
        {!summary && <span className="role-pill">{humanize(profile.role)}</span>}
      </div>
      {student ? (
        <>
          {summary ? (
            <dl className="profile-summary-details">
              <div>
                <dt>Student ID</dt>
                <dd>{student.studentId ?? "Not recorded"}</dd>
              </div>
              <div>
                <dt>Major</dt>
                <dd>{student.major ?? "Not declared"}</dd>
              </div>
              <div>
                <dt>Current semester</dt>
                <dd>{student.currentSemester ?? "Not recorded"}</dd>
              </div>
            </dl>
          ) : (
            <dl className="profile-details">
              <div>
                <dt>Student ID</dt>
                <dd>{student.studentId ?? "Not recorded"}</dd>
              </div>
              <div>
                <dt>Student type</dt>
                <dd>{humanize(student.studentType)}</dd>
              </div>
              <div>
                <dt>Major</dt>
                <dd>{student.major ?? "Not declared"}</dd>
              </div>
              <div>
                <dt>Faculty</dt>
                <dd>{student.faculty ?? "Not recorded"}</dd>
              </div>
              <div>
                <dt>Current semester</dt>
                <dd>{student.currentSemester ?? "Not recorded"}</dd>
              </div>
              <div>
                <dt>Academic standing</dt>
                <dd>
                  {student.academicStanding ? humanize(student.academicStanding) : "Not recorded"}
                </dd>
              </div>
            </dl>
          )}
          <div className="profile-footer">
            <div className="profile-footer-item">
              <span className="soft-icon">
                <Icon name="calendar" />
              </span>
              <div>
                <span className="detail-label">Schedule status</span>
                <strong>{humanize(student.schedule.status)}</strong>
              </div>
            </div>
            {!summary && student.studentType === "advising-student" && (
              <div className="profile-footer-item">
                <span className="soft-icon">
                  <Icon name="person" />
                </span>
                <div>
                  <span className="detail-label">Assigned advisor</span>
                  <strong>{student.assignedAdvisor?.fullName ?? "Not assigned yet"}</strong>
                  {student.assignedAdvisor && (
                    <a href={`mailto:${student.assignedAdvisor.email}`}>
                      {student.assignedAdvisor.email}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      ) : !summary ? (
        <div className="staff-profile-note">
          <Icon name="book" />
          <p>Your {humanize(profile.role).toLowerCase()} account is managed by the university.</p>
        </div>
      ) : null}
    </section>
  );
}
