import type { paths } from "../api/schema";
import { Link } from "react-router";
import { humanize } from "./labels";
import { Icon } from "./Icon";
import { glassPanel, softIcon, eyebrow, detailLabel } from "./styles";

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
      className={`${glassPanel} relative p-[30px] max-[650px]:p-[22px]`}
      aria-labelledby="profile-name"
    >
      {summary && (
        <Link
          to="/profile"
          className="absolute top-6 right-6 grid size-[38px] place-items-center rounded-xl border border-white bg-white/70 text-secondary hover:bg-white max-[650px]:top-[18px] max-[650px]:right-[18px]"
          aria-label="View full profile"
          title="View full profile"
        >
          <Icon name="expand" />
        </Link>
      )}
      <div
        className={`flex gap-[18px] max-[650px]:gap-3 ${summary ? "items-start pr-[46px]" : "items-center max-[650px]:flex-wrap"}`}
      >
        <div
          className="grid size-[68px] shrink-0 place-items-center rounded-[22px] border-[3px] border-white bg-[linear-gradient(145deg,#1f2937,#526174)] text-[22px] font-semibold text-white shadow-[0_5px_14px_#090a0f1a] max-[650px]:size-[52px] max-[650px]:rounded-[17px] max-[650px]:text-lg"
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className={`min-w-0 ${summary ? "flex-1" : "max-[650px]:w-[calc(100%-64px)]"}`}>
          <p className={eyebrow}>Your profile</p>
          <h2
            className="mb-1 text-[24px] font-semibold tracking-[-0.03em] [overflow-wrap:anywhere] max-[650px]:text-[20px]"
            id="profile-name"
          >
            {profile.fullName}
          </h2>
          {summary ? (
            <span className="mt-1.5 inline-flex rounded-[30px] bg-ink px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-white">
              {humanize(profile.role)}
            </span>
          ) : (
            <a
              className="text-xs text-[#62666f] [overflow-wrap:anywhere]"
              href={`mailto:${profile.email}`}
            >
              {profile.email}
            </a>
          )}
        </div>
        {!summary && (
          <span className="ml-auto rounded-[30px] bg-ink px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-white max-[650px]:ml-16">
            {humanize(profile.role)}
          </span>
        )}
      </div>
      {student ? (
        <>
          {summary ? (
            <dl className="mt-[26px] mb-[22px] grid grid-cols-3 gap-4 max-[650px]:gap-3 [&_dd]:text-[13px] [&_dd]:font-semibold [&_dd]:[overflow-wrap:anywhere] [&_dt]:mb-[7px] [&_dt]:text-[10px] [&_dt]:font-semibold [&_dt]:text-subtle">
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
            <dl className="mt-7 mb-[22px] grid grid-cols-3 gap-3 max-[650px]:grid-cols-2 [&>div]:min-w-0 [&>div]:rounded-2xl [&>div]:border [&>div]:border-white [&>div]:bg-white/66 [&>div]:p-[18px] max-[650px]:[&>div]:p-3.5 [&_dd]:text-[13px] [&_dd]:font-semibold [&_dd]:[overflow-wrap:anywhere] [&_dt]:mb-[7px] [&_dt]:block [&_dt]:text-[10px] [&_dt]:font-semibold [&_dt]:text-subtle">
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
          <div className="flex flex-wrap gap-7 border-t border-[#090a0f0a] pt-[22px]">
            <div className="flex items-start gap-3">
              <span className={softIcon}>
                <Icon name="calendar" />
              </span>
              <div>
                <span className={detailLabel}>Schedule status</span>
                <strong className="block text-[13px] font-semibold">
                  {humanize(student.schedule.status)}
                </strong>
              </div>
            </div>
            {!summary && student.studentType === "advising-student" && (
              <div className="flex items-start gap-3">
                <span className={softIcon}>
                  <Icon name="person" />
                </span>
                <div>
                  <span className={detailLabel}>Assigned advisor</span>
                  <strong className="block text-[13px] font-semibold">
                    {student.assignedAdvisor?.fullName ?? "Not assigned yet"}
                  </strong>
                  {student.assignedAdvisor && (
                    <a
                      className="block text-xs text-secondary [overflow-wrap:anywhere]"
                      href={`mailto:${student.assignedAdvisor.email}`}
                    >
                      {student.assignedAdvisor.email}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      ) : !summary ? (
        <div className="mt-7 flex items-center gap-3 rounded-2xl bg-white/50 p-[18px] text-[13px] text-[#62666f]">
          <Icon name="book" />
          <p>Your {humanize(profile.role).toLowerCase()} account is managed by the university.</p>
        </div>
      ) : null}
    </section>
  );
}
