import { Link } from "react-router";
import { useOwnProfile } from "../../shared/api/accounts";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { pageIntro, pageTitle, textLink } from "../../shared/ui/styles";
import { TodayScheduleCard } from "./components/TodayScheduleCard";
import { useToday } from "./today";
import { formatCairoDate } from "../../shared/ui/labels";

export function HomePage() {
  const profile = useOwnProfile();
  const now = useToday();
  const today = formatCairoDate(now, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const student = profile.data?.student;
  return (
    <div className="mx-auto w-full max-w-[1280px]">
      <header className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Home</h1>
        </div>
        <time className="text-sm text-muted" dateTime={now.toISOString()}>
          {today}
        </time>
      </header>
      <QueryState
        pending={profile.isPending}
        error={profile.isError}
        retry={() => profile.refetch()}
      />
      {profile.data && (
        <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
          <div className="min-w-0 space-y-7">
            {student ? (
              <div>
                <TodayScheduleCard now={now} />
              </div>
            ) : (
              <div className={`border-b border-line pb-6`}>
                <h2 className="font-editorial text-2xl">Academic work</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Open the student roster to review academic records and scheduling progress.
                </p>
                <Link to="/roster" className={textLink + " mt-4"}>
                  Open student roster <Icon name="arrow" />
                </Link>
              </div>
            )}
            <div>
              <ProfileCard profile={profile.data} summary />
            </div>
            {student && (
              <div
                className={`flex flex-wrap items-start justify-between gap-4 border-y border-line py-5`}
              >
                <div>
                  <h2 className="text-base font-semibold">Registered courses & slots</h2>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">
                    Check your course load, assigned groups and meeting details.
                  </p>
                </div>
                <Link to="/schedule" className={textLink}>
                  View registered schedule <Icon name="arrow" />
                </Link>
              </div>
            )}
          </div>
          <div>
            <NotificationInbox compact />
          </div>
        </div>
      )}
    </div>
  );
}
