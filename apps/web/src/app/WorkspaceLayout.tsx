import { NavLink, Outlet } from "react-router";
import { LogoutButton } from "../pages/accounts/LogoutButton";
import { useAccount } from "../pages/accounts/session";
import logo from "../pages/accounts/assets/chronos-logo.png";
import { humanize } from "../shared/ui/labels";
import { Icon } from "../shared/ui/Icon";
import "./workspace.css";

export function WorkspaceLayout() {
  const account = useAccount();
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
      </nav>
    </div>
  );
}
