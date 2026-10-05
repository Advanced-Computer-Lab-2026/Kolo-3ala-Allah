import { Link } from "react-router";
import { useOwnProfile } from "../../shared/api/accounts";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";
import { pageIntro, eyebrow, pageTitle, pageSubtitle, glassButton } from "../../shared/ui/styles";

export function ProfilePage() {
  const profile = useOwnProfile();
  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Your university account</p>
          <h1 className={pageTitle}>My profile</h1>
          <p className={pageSubtitle}>Your identity and academic details, in one place.</p>
        </div>
        <Link to="/" className={glassButton}>
          Back to home
        </Link>
      </div>
      <QueryState
        pending={profile.isPending}
        error={profile.isError}
        retry={() => profile.refetch()}
      />
      {profile.data && <ProfileCard profile={profile.data} />}
    </div>
  );
}
