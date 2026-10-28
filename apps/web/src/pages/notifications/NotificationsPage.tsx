import { Link } from "react-router";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { pageIntro, pageTitle, glassButton } from "../../shared/ui/styles";

export function NotificationsPage() {
  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Notifications</h1>
        </div>
        <Link to="/" className={glassButton}>
          Back to home
        </Link>
      </div>
      <NotificationInbox />
    </div>
  );
}
