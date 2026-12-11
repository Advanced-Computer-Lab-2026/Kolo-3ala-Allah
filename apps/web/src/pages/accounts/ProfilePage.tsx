import type { ReactNode } from "react";
import { Link } from "react-router";
import type { paths } from "../../shared/api/schema";
import { useOwnProfile } from "../../shared/api/accounts";
import { useAccount } from "./session";
import { useWallet } from "../../shared/api/finance";
import { useUnreadNotificationCount } from "../../shared/api/notifications";
import { useWeeklySchedule } from "../../shared/api/schedules";
import { CountUp } from "../../shared/ui/CountUp";
import { Icon } from "../../shared/ui/Icon";
import { QueryState } from "../../shared/ui/QueryState";
import { humanize } from "../../shared/ui/labels";
import {
  badge,
  glassButton,
  glassPanel,
  iconLean,
  iconLeanBack,
  interactivePanel,
  pageIntro,
  pageTitle,
  textLink,
} from "../../shared/ui/styles";

type Profile =
  paths["/api/accounts/profile"]["get"]["responses"][200]["content"]["application/json"];
type Student = NonNullable<Profile["student"]>;

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dlClasses =
  "grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:text-sm [&_dd]:font-semibold [&_dd]:text-ink [&_dt]:text-xs [&_dt]:text-muted";

/** Where each role most often goes next; every link is a page the role can open. */
function shortcutsFor(role: Profile["role"]) {
  const student = role === "normal-student" || role === "advising-student";
  const links: { to: string; label: string }[] = [{ to: "/timetable", label: "Timetable" }];
  if (student) links.push({ to: "/schedule", label: "Registered schedule" });
  if (role === "advising-student")
    links.push(
      { to: "/academic-history", label: "Academic history" },
      { to: "/transcript", label: "Transcript" },
    );
  if (role === "normal-student") links.push({ to: "/requests", label: "Swaps" });
  if (role === "advisor") links.push({ to: "/advising", label: "Advisees" });
  if (role === "advisor" || role === "coordinator" || role === "administrator")
    links.push({ to: "/roster", label: "Students" });
  if (role === "coordinator") links.push({ to: "/pending-work", label: "Pending work" });
  if (role === "administrator") links.push({ to: "/courses", label: "Courses" });
  links.push({ to: "/ai-agents", label: "Connect an AI agent" });
  return links;
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-label={title}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function AcademicRecord({ student }: { student: Student }) {
  const probation = student.academicStanding === "probation";
  return (
    <Panel
      title="Academic record"
      action={
        student.academicStanding && (
          <span className={probation ? badge.warning : badge.success}>
            {humanize(student.academicStanding)}
          </span>
        )
      }
    >
      <dl className={dlClasses}>
        <div>
          <dt>Student ID</dt>
          <dd>{student.studentId ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Student type</dt>
          <dd>{humanize(student.studentType)}</dd>
        </div>
        <div>
          <dt>Faculty</dt>
          <dd>{student.faculty ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Major</dt>
          <dd>{student.major ?? "Not declared"}</dd>
        </div>
        <div>
          <dt>Current semester</dt>
          <dd>{student.currentSemester ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Schedule status</dt>
          <dd>{humanize(student.schedule.status)}</dd>
        </div>
      </dl>
    </Panel>
  );
}

/** Built only from the student's released weekly schedule; nothing is estimated. */
function CurrentTerm() {
  const week = useWeeklySchedule(null, true);
  const schedule = week.data?.schedule;
  const sessions = schedule?.sessions ?? [];
  const courses = new Set(sessions.map((session) => session.courseCode)).size;
  const days = [...new Set(sessions.map((session) => session.day))].sort((a, b) => a - b);
  return (
    <Panel
      title="This term"
      action={
        <Link to="/timetable" className={textLink}>
          Open timetable <Icon name="arrow" />
        </Link>
      }
    >
      <QueryState
        variant="compact"
        pending={week.isPending}
        error={week.isError}
        retry={() => week.refetch()}
        pendingMessage="Loading your schedule…"
      />
      {week.data && !schedule && (
        <p className="text-sm leading-relaxed text-muted">
          Your schedule for the current term is not available yet. It appears here once it is
          released.
        </p>
      )}
      {schedule && (
        <dl className={dlClasses}>
          <div>
            <dt>Term</dt>
            <dd>{schedule.term.name}</dd>
          </div>
          <div>
            <dt>Group</dt>
            <dd>{schedule.groupNumber ?? "Individual schedule"}</dd>
          </div>
          <div>
            <dt>Courses</dt>
            <dd>
              <CountUp value={courses} />
            </dd>
          </div>
          <div>
            <dt>Weekly sessions</dt>
            <dd>
              <CountUp value={sessions.length} />
            </dd>
          </div>
          <div className="col-span-2">
            <dt>On campus</dt>
            <dd>{days.length ? days.map((day) => weekdays[day]).join(", ") : "No sessions"}</dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}

function WalletSummary() {
  const wallet = useWallet();
  return (
    <Link to="/wallet" className={`${interactivePanel} block p-5`}>
      <p className="text-xs text-muted">Wallet balance</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight text-ink">
          {wallet.data ? (
            <CountUp value={wallet.data.balance} format={(value) => money.format(value)} />
          ) : wallet.isError ? (
            "Unavailable"
          ) : (
            "…"
          )}
        </p>
        <Icon name="arrow" className={`${iconLean} text-secondary`} />
      </div>
    </Link>
  );
}

function NotificationsSummary() {
  const unread = useUnreadNotificationCount();
  const count = unread.data;
  return (
    <Link to="/notifications" className={`${interactivePanel} block p-5`}>
      <p className="text-xs text-muted">Notifications</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">
          {count === undefined ? (
            "Checking…"
          ) : count === 0 ? (
            "You're all caught up"
          ) : (
            <>
              <CountUp value={count} /> unread
            </>
          )}
        </p>
        <Icon name="arrow" className={`${iconLean} text-secondary`} />
      </div>
    </Link>
  );
}

export function ProfilePage() {
  const profile = useOwnProfile();
  const account = useAccount();
  const clubHead = account.data?.clubHead;
  const data = profile.data;
  const student = data?.student;
  return (
    <div className="mx-auto w-full max-w-[1280px]">
      <div className={pageIntro}>
        <h1 className={pageTitle}>My profile</h1>
        <Link to="/" className={glassButton}>
          <Icon name="chevronLeft" className={iconLeanBack} />
          Back to home
        </Link>
      </div>
      <QueryState
        pending={profile.isPending}
        error={profile.isError}
        retry={() => profile.refetch()}
      />
      {data && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <div className="min-w-0 space-y-6">
            <section
              className={`${glassPanel} flex flex-wrap items-center gap-5 p-5 sm:p-6`}
              aria-labelledby="profile-name"
            >
              <span
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-2xl font-semibold text-white shadow-[0_6px_16px_-8px_#11554fb3]"
              >
                {data.fullName.trim().charAt(0).toUpperCase() || "?"}
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="profile-name" className="text-xl font-semibold break-words text-ink">
                  {data.fullName}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {clubHead ? "Club head" : humanize(data.role)}
                </p>
                {clubHead && <p className="mt-1 text-sm text-ink">{clubHead.clubName}</p>}
                <a
                  className="mt-1 inline-block text-sm break-all text-secondary underline decoration-accent/30 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-accent"
                  href={`mailto:${data.email}`}
                >
                  {data.email}
                </a>
              </div>
            </section>
            {student && <AcademicRecord student={student} />}
            {student && <CurrentTerm />}
            <Panel title="Account">
              <dl className={dlClasses}>
                <div className="col-span-2 sm:col-span-1">
                  <dt>Sign-in email</dt>
                  <dd>{data.email}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{clubHead ? "Club head" : humanize(data.role)}</dd>
                </div>
                <div>
                  <dt>Time zone</dt>
                  <dd>Cairo (schedule times)</dd>
                </div>
              </dl>
              <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
                Accounts are provided by the university. To change your password, sign out and use
                “Forgot password?” on the sign-in page.
              </p>
            </Panel>
          </div>
          <div className="min-w-0 space-y-4">
            {student?.studentType === "advising-student" && (
              <Panel title="Advisor">
                {student.assignedAdvisor ? (
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-wash text-sm font-semibold text-secondary"
                    >
                      {student.assignedAdvisor.fullName.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold break-words text-ink">
                        {student.assignedAdvisor.fullName}
                      </p>
                      <a
                        className="text-sm break-all text-secondary underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
                        href={`mailto:${student.assignedAdvisor.email}`}
                      >
                        {student.assignedAdvisor.email}
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted">No advisor has been assigned yet.</p>
                )}
              </Panel>
            )}
            {student?.studentType === "advising-student" && <WalletSummary />}
            <NotificationsSummary />
            <Panel title="Shortcuts">
              <ul className="-mx-2 grid gap-0.5">
                {shortcutsFor(data.role).map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="group flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm font-semibold text-ink transition-[background-color,color] duration-150 hover:bg-wash hover:text-secondary"
                    >
                      {link.label}
                      <Icon name="chevronRight" className={`${iconLean} text-muted`} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
