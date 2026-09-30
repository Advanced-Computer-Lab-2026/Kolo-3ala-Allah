import { Link } from "react-router";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { pageIntro, eyebrow, pageTitle, pageSubtitle, glassButton } from "../../shared/ui/styles";

export function NotificationsPage() {
  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Stay in the loop</p>
          <h1 className={pageTitle}>Your updates</h1>
          <p className={pageSubtitle}>University notifications, ready when you are.</p>
        </div>
        <Link to="/" className={glassButton}>
          Back to home
        </Link>
      </div>
      <NotificationInbox />
    </div>
  );
}
