import { NavLink, Outlet } from "react-router";
import { LogoutButton } from "../pages/accounts/LogoutButton";
import { useAccount } from "../pages/accounts/session";
import logo from "../shared/assets/chronos-logo.png";
import { humanize } from "../shared/ui/labels";
import { Icon } from "../shared/ui/Icon";
import { useUnreadNotificationCount } from "../shared/api/notifications";
import { DockLink } from "./DockLink";

export function WorkspaceLayout() {
  const account = useAccount();
  const unread = useUnreadNotificationCount();
  return (
    <div className="min-h-svh bg-[radial-gradient(ellipse_at_75%_15%,#f7f9fd_0,transparent_50%),linear-gradient(150deg,#e8ecf1,#dce2e9)] font-chronos leading-[1.55] text-ink">
      <a className="absolute -top-20 left-5 z-30 bg-white p-2.5 focus:top-2.5" href="#main-content">
        Skip to content
      </a>
      <header className="flex w-full items-center justify-between gap-5 border-b border-white/80 bg-white/65 px-6 py-[18px] backdrop-blur-[28px] max-[650px]:px-4 max-[650px]:py-3.5">
        <NavLink to="/" className="flex items-center gap-3">
          <img
            className="size-[42px] rounded-[14px] border border-white bg-white/73 p-[5px] object-contain shadow-[0_2px_8px_#090a0f0a] max-[650px]:size-9"
            src={logo}
            alt=""
          />
          <span>
            <strong className="block text-base tracking-[-0.025em] max-[650px]:text-sm">
              Chronos GUC
            </strong>
            <small className="block text-[11px] text-muted max-[650px]:text-[10px]">
              University scheduling
            </small>
          </span>
        </NavLink>
        <div className="flex items-center gap-5 max-[650px]:gap-2.5">
          <NavLink
            to="/notifications"
            className="relative grid size-10 place-items-center rounded-xl border border-white bg-white/60"
            aria-label={
              unread.data === undefined ? "Notifications" : `Notifications, ${unread.data} unread`
            }
          >
            <Icon name="bell" />
            {unread.data !== undefined && unread.data > 0 && (
              <span className="absolute -top-[5px] -right-2 min-w-[18px] rounded-[30px] border-2 border-surface bg-ink px-1 text-center text-[9px] text-white">
                {unread.data > 99 ? "99+" : unread.data}
              </span>
            )}
          </NavLink>
          <span className="text-xs text-muted max-[650px]:hidden">
            {account.data && humanize(account.data.role)}
          </span>
          <LogoutButton />
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto w-full px-6 pt-[42px] pb-[132px] max-[650px]:px-4 max-[650px]:pt-7 max-[650px]:pb-[130px]"
      >
        <Outlet />
      </main>
      <nav
        className="fixed bottom-[max(22px,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 gap-2 rounded-[23px] border border-white/90 bg-white/70 p-2 shadow-dock backdrop-blur-[3px]"
        aria-label="Main navigation"
      >
        <DockLink to="/" end>
          <Icon name="home" />
          <span>Home</span>
        </DockLink>
        <DockLink to="/timetable">
          <Icon name="calendar" />
          <span>Timetable</span>
        </DockLink>
        {account.data &&
          (account.data.role === "normal-student" ||
            account.data.role === "coordinator" ||
            account.data.role === "administrator") && (
            <DockLink to="/requests">
              <Icon name="swap" />
              <span>Swaps</span>
            </DockLink>
          )}
        {(account.data?.role === "normal-student" || account.data?.role === "advising-student") && (
          <NavLink
            to="/schedule"
            className="flex min-w-[84px] flex-col items-center gap-[5px] rounded-2xl px-3.5 py-2.5 text-[10px] font-semibold text-[#62666f] hover:bg-white/50 aria-[current=page]:bg-white/93 aria-[current=page]:text-ink"
          >
            <Icon name="calendar" />
            <span>Schedule</span>
          </NavLink>
        )}
        {account.data?.role === "advising-student" && (
          <DockLink to="/wallet">
            <Icon name="wallet" />
            <span>Wallet</span>
          </DockLink>
        )}
        {account.data?.role === "advising-student" && (
          <DockLink to="/academic-history">
            <Icon name="book" />
            <span>History</span>
          </DockLink>
        )}
        {account.data &&
          (account.data.role === "administrator" ||
            account.data.role === "coordinator" ||
            account.data.role === "advisor") && (
            <DockLink to="/roster">
              <Icon name="users" />
              <span>Students</span>
            </DockLink>
          )}
        {account.data?.role === "advising-student" && (
          <DockLink to="/transcript">
            <Icon name="book" />
            <span>Transcript</span>
          </DockLink>
        )}
        {account.data?.role === "advisor" && (
          <DockLink to="/advising">
            <Icon name="users" />
            <span>Advisees</span>
          </DockLink>
        )}
        {account.data?.role === "administrator" && (
          <>
            <DockLink to="/offerings">
              <Icon name="book" />
              <span>Offerings</span>
            </DockLink>
            <DockLink to="/terms">
              <Icon name="list" />
              <span>Terms</span>
            </DockLink>
          </>
        )}
        {account.data?.role === "administrator" && (
          <DockLink to="/courses">
            <Icon name="book" />
            <span>Courses</span>
          </DockLink>
        )}
        {account.data?.role === "coordinator" && (
          <DockLink to="/schedule-templates">
            <Icon name="calendar" />
            <span>Templates</span>
          </DockLink>
        )}
        {account.data?.role === "advising-student" && (
          <DockLink to="/scheduling-preferences">
            <Icon name="list" />
            <span>Preferences</span>
          </DockLink>
        )}
      </nav>
    </div>
  );
}
