import { useOwnProfile } from "../../shared/api/accounts";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { glassPanel, pageIntro, eyebrow, pageTitle, pageSubtitle } from "../../shared/ui/styles";

export function HomePage() {
  const profile = useOwnProfile();
  const today = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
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
        <div>
          <QueryState
            pending={profile.isPending}
            error={profile.isError}
            retry={() => profile.refetch()}
          />
          {profile.data && <ProfileCard profile={profile.data} summary />}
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
