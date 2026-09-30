import { useOwnProfile } from "../../shared/api/queries";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";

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
    <>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Your university, connected</p>
          <h1>Welcome{profile.data ? `, ${profile.data.fullName.split(" ")[0]}` : " back"}.</h1>
          <p>A little clarity for the semester ahead.</p>
        </div>
        <time className="page-date">{today}</time>
      </div>
      <div className="home-grid">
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
      <div className="glass home-note">
        <Icon name="book" />
        <p>
          Your profile reflects university records. Contact the university if your details need a
          correction.
        </p>
      </div>
    </>
  );
}
