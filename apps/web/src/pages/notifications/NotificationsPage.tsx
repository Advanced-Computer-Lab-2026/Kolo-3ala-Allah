import { Link } from "react-router";
import { NotificationInbox } from "../../shared/ui/NotificationInbox";
import { Icon } from "../../shared/ui/Icon";
import { pageIntro, pageTitle, glassButton, iconLeanBack } from "../../shared/ui/styles";

export function NotificationsPage() {
  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Notifications</h1>
        </div>
        <Link to="/" className={glassButton}>
          <Icon name="chevronLeft" className={iconLeanBack} />
          Back to home
        </Link>
      </div>
      <NotificationInbox />
    </div>
  );
}
