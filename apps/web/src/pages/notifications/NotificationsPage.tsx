import { Link } from "react-router";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";

export function NotificationsPage() {
  return (
    <>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Stay in the loop</p>
          <h1>Your updates</h1>
          <p>University notifications, ready when you are.</p>
        </div>
        <Link to="/" className="glass-button">
          Back to home
        </Link>
      </div>
      <NotificationInbox />
    </>
  );
}
