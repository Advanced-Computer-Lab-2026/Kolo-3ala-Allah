import { useOwnProfile } from "../../shared/api/accounts";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { glassPanel, pageIntro, eyebrow, pageTitle, pageSubtitle } from "../../shared/ui/styles";
import { TodayScheduleCard } from "./components/TodayScheduleCard";
import { useToday } from "./today";

export function HomePage() {
  const profile = useOwnProfile();
  const now = useToday();
  const today = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Your university, connected</p>
          <h1 className={pageTitle}>
            Welcome{profile.data ? `, ${profile.data.fullName.split(" ")[0]}` : " back"}.
          </h1>
          <p className={pageSubtitle}>A little clarity for the semester ahead.</p>
        </div>
        <time className="text-xs whitespace-nowrap text-[#62666f]">{today}</time>
      </div>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-6 max-[1000px]:grid-cols-1">
        <div className="min-w-0 space-y-6">
          <QueryState
            pending={profile.isPending}
            error={profile.isError}
            retry={() => profile.refetch()}
          />
          {profile.data && <ProfileCard profile={profile.data} summary />}
          {profile.data?.student && <TodayScheduleCard now={now} />}
        </div>
        <NotificationInbox compact />
      </div>
      <div
        className={`${glassPanel} mt-6 flex items-center gap-3.5 px-6 py-5 text-xs text-[#62666f]`}
      >
        <Icon name="book" />
        <p>
          Your profile reflects university records. Contact the university if your details need a
          correction.
        </p>
      </div>
    </div>
  );
}
