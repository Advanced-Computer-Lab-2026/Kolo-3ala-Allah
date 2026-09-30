import { NavLink, Outlet } from "react-router";
import { LogoutButton } from "../pages/accounts/LogoutButton";
import { useAccount } from "../pages/accounts/session";
import logo from "../pages/accounts/assets/chronos-logo.png";
import { humanize } from "../shared/ui/labels";
import { Icon } from "../shared/ui/Icon";
import "./workspace.css";
import { useUnreadNotificationCount } from "../shared/api/queries";

export function WorkspaceLayout() {
  const account = useAccount();
  const unread = useUnreadNotificationCount();
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="workspace-header">
        <NavLink to="/" className="workspace-brand">
          <img src={logo} alt="" />
          <span>
            <strong>Chronos GUC</strong>
            <small>University scheduling</small>
          </span>
        </NavLink>
        <div className="header-account">
          <NavLink
            to="/notifications"
            className="header-notifications"
            aria-label={
              unread.data === undefined ? "Notifications" : `Notifications, ${unread.data} unread`
            }
          >
            <Icon name="bell" />
            {unread.data !== undefined && unread.data > 0 && (
              <span className="header-notification-count">
                {unread.data > 99 ? "99+" : unread.data}
              </span>
            )}
          </NavLink>
          <span className="header-role">{account.data && humanize(account.data.role)}</span>
          <LogoutButton />
        </div>
      </header>
      <main id="main-content" className="workspace-content">
        <Outlet />
      </main>
      <nav className="workspace-dock" aria-label="Main navigation">
        <NavLink to="/" end>
          <Icon name="home" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/profile">
          <Icon name="person" />
          <span>My profile</span>
        </NavLink>
        <NavLink to="/notifications">
          <Icon name="bell" />
          <span>Notifications</span>
        </NavLink>
      </nav>
    </div>
  );
}
