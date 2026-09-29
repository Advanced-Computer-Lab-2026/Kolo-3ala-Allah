import { Link } from "react-router";
import { useOwnProfile } from "../../shared/api/queries";
import { ProfileCard } from "../../shared/ui/ProfileCard";
import { QueryState } from "../../shared/ui/QueryState";

export function ProfilePage() {
  const profile = useOwnProfile();
  return (
    <>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Your university account</p>
          <h1>My profile</h1>
          <p>Your identity and academic details, in one place.</p>
        </div>
        <Link to="/" className="glass-button">
          Back to home
        </Link>
      </div>
      <QueryState
        pending={profile.isPending}
        error={profile.isError}
        retry={() => profile.refetch()}
      />
      {profile.data && <ProfileCard profile={profile.data} />}
    </>
  );
}
