import type { paths } from "../api/schema";
import { humanize } from "./labels";
import { Icon } from "./Icon";

type Profile =
  paths["/api/accounts/profile"]["get"]["responses"][200]["content"]["application/json"];
export function ProfileCard({ profile }: { profile: Profile }) {
  const { student } = profile;
  const initials = profile.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <section className="glass profile-card" aria-labelledby="profile-name">
      <div className="profile-heading">
        <div className="profile-avatar" aria-hidden="true">
          {initials}
        </div>
        <div className="profile-identity">
          <p className="eyebrow">Your profile</p>
          <h2 id="profile-name">{profile.fullName}</h2>
          <a className="profile-email" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </div>
        <span className="role-pill">{humanize(profile.role)}</span>
      </div>
      {student ? (
        <>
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
            {student.studentType === "advising-student" && (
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
      ) : (
        <div className="staff-profile-note">
          <Icon name="book" />
          <p>Your {humanize(profile.role).toLowerCase()} account is managed by the university.</p>
        </div>
      )}
    </section>
  );
}
