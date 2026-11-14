import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { LogoutButton } from "../pages/accounts/LogoutButton";
import { useAccount } from "../pages/accounts/session";
import { humanize } from "../shared/ui/labels";
import { Icon } from "../shared/ui/Icon";
import { useUnreadNotificationCount } from "../shared/api/notifications";
import { Dialog, DialogClose } from "../shared/ui/Dialog";

type NavigationItem = {
  to: string;
  label: string;
  icon: Parameters<typeof Icon>[0]["name"];
  group: string;
};
export function workspaceNavigation(role?: string): NavigationItem[] {
  const items: NavigationItem[] = [{ to: "/", label: "Home", icon: "home", group: "Workspace" }];
  const student = role === "normal-student" || role === "advising-student";
  items.push({
    to: "/timetable",
    label: "Timetable",
    icon: "calendar",
    group: student ? "My studies" : "Academic work",
  });
  if (student)
    items.push({
      to: "/schedule",
      label: "Registered schedule",
      icon: "list",
      group: "My studies",
    });
  if (role === "normal-student" || role === "coordinator" || role === "administrator")
    items.push({
      to: "/requests",
      label: "Swaps",
      icon: "swap",
      group: student ? "My studies" : "Academic work",
    });
  if (role === "advising-student")
    items.push(
      { to: "/academic-history", label: "Academic history", icon: "book", group: "My studies" },
      // Requirement 114: the student's accepted graduation plan.
      { to: "/my-graduation-plan", label: "Graduation plan", icon: "file", group: "My studies" },
      { to: "/transcript", label: "Transcript", icon: "file", group: "My studies" },
      { to: "/scheduling-preferences", label: "Preferences", icon: "sliders", group: "My studies" },
      { to: "/wallet", label: "Wallet", icon: "wallet", group: "My account" },
    );
  if (["advisor", "coordinator", "administrator"].includes(role ?? ""))
    items.push({ to: "/roster", label: "Students", icon: "users", group: "Academic work" });
  if (role === "coordinator")
    items.push({
      to: "/pending-work",
      label: "Pending work",
      icon: "list",
      group: "Academic work",
    });
  if (role === "coordinator" || role === "administrator")
    items.push({
      to: "/schedule-history",
      label: "Schedule history",
      icon: "file",
      group: "Academic work",
    });
  if (role === "advisor")
    items.push({ to: "/advising", label: "Advisees", icon: "person", group: "Academic work" });
  if (role === "advisor" || role === "coordinator")
    items.push({
      to: "/graduation-plans",
      label: "Graduation plans",
      icon: "file",
      group: "Academic work",
    });
  if (role === "administrator")
    items.push(
      { to: "/courses", label: "Courses", icon: "book", group: "Administration" },
      { to: "/offerings", label: "Offerings", icon: "layers", group: "Administration" },
      { to: "/terms", label: "Terms", icon: "calendar", group: "Administration" },
    );
  if (role === "coordinator")
    items.push(
      { to: "/schedule-templates", label: "Templates", icon: "layers", group: "Administration" },
      { to: "/accounts/advisors", label: "Advisors", icon: "person", group: "Administration" },
      { to: "/extra-hours", label: "Extra hours", icon: "search", group: "Academic work" },
    );
  if (role === "coordinator" || role === "administrator")
    items.push({
      to: "/extra-hours/financial-records",
      label: "Extra-hours records",
      icon: "wallet",
      group: "Academic work",
    });
  return [...items, { to: "/profile", label: "My profile", icon: "person", group: "My account" }];
}

function Navigation({
  items,
  onNavigate,
  collapsed = false,
}: {
  items: NavigationItem[];
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  return (
    <nav aria-label="Main navigation" className="space-y-6">
      {[...new Set(items.map((item) => item.group))].map((group) => (
        <div key={group}>
          <p
            className={
              "overflow-hidden whitespace-nowrap px-3 text-[11px] leading-4 font-semibold tracking-[0.1em] text-muted uppercase transition-[max-height,margin,opacity] duration-250 motion-reduce:transition-none " +
              (collapsed ? "mb-0 max-h-0 opacity-0" : "mb-2 max-h-4 opacity-100")
            }
          >
            <span
              className={
                "transition-opacity duration-250 motion-reduce:transition-none " +
                (collapsed ? "opacity-0" : "opacity-100")
              }
            >
              {group}
            </span>
          </p>
          <ul className="space-y-1">
            {items
              .filter((item) => item.group === group)
              .map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={
                      "flex h-11 w-full items-center rounded-lg px-3 text-sm font-medium text-muted transition-[gap,background-color] duration-250 motion-reduce:transition-none [&_svg]:shrink-0 hover:bg-wash hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:text-white aria-[current=page]:hover:bg-secondary aria-[current=page]:hover:text-white " +
                      (collapsed ? "gap-0" : "gap-3")
                    }
                  >
                    <Icon name={item.icon} />
                    <span
                      className={
                        "min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-opacity duration-250 motion-reduce:transition-none " +
                        (collapsed ? "opacity-0" : "opacity-100")
                      }
                    >
                      {item.label}
                    </span>
                  </NavLink>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  return (
    <div
      ref={root}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="Account options"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-11 place-items-center rounded-lg text-muted hover:bg-wash"
      >
        <Icon name="more" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-40 mb-2 min-w-36 rounded-lg border border-line bg-white p-1 shadow-lg">
          <LogoutButton />
        </div>
      )}
    </div>
  );
}

export function WorkspaceLayout() {
  const account = useAccount();
  const unread = useUnreadNotificationCount();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const content = useRef<HTMLElement>(null);
  const firstLoad = useRef(true);
  const items = workspaceNavigation(account.data?.role);
  const current = items.find((item) => item.to === location.pathname);
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    content.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);
  return (
    <div className="min-h-svh bg-surface font-chronos text-ink">
      <a
        className="fixed -top-20 left-4 z-[100] rounded-md bg-accent px-4 py-3 text-sm font-semibold text-white focus:top-3"
        href="#main-content"
      >
        Skip to content
      </a>
      <aside
        aria-label="Sidebar"
        className={
          "fixed inset-y-0 left-0 z-50 hidden flex-col border-r border-line bg-[#fafaf7] py-4 transition-[width,padding] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:flex " +
          (collapsed ? "w-[72px] px-[14px]" : "w-[232px] px-4")
        }
      >
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
          className="absolute top-5 -right-3 grid size-6 place-items-center rounded-full border border-line bg-white text-muted shadow-sm hover:text-secondary"
        >
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} />
        </button>
        <NavLink
          to="/"
          aria-label="Chronos home"
          className={
            "flex h-10 shrink-0 items-center gap-3 overflow-hidden px-3 transition-[margin] duration-250 motion-reduce:transition-none " +
            (collapsed ? "mb-6" : "mb-8")
          }
        >
          <span className="shrink-0 text-secondary">
            <Icon name="clock" />
          </span>
          <span
            className={
              "overflow-hidden font-editorial text-2xl whitespace-nowrap tracking-tight transition-opacity duration-250 motion-reduce:transition-none " +
              (collapsed ? "opacity-0" : "opacity-100")
            }
          >
            Chronos
          </span>
        </NavLink>
        <div className="min-h-0 flex-1 overflow-y-auto pb-5">
          <Navigation items={items} collapsed={collapsed} />
        </div>
        <div
          className={
            "flex items-center gap-2 border-t border-line pt-4 " +
            (collapsed ? "justify-center" : "justify-between")
          }
        >
          <div className={collapsed ? "sr-only" : "min-w-0 flex-1 pl-3"}>
            <p className="truncate text-xs font-semibold text-ink">
              {account.data?.name ?? "University account"}
            </p>
            <p className="mt-1 text-xs text-muted">{account.data && humanize(account.data.role)}</p>
          </div>
          <AccountMenu />
        </div>
      </aside>
      <div
        className={
          "flex min-h-svh min-w-0 flex-col pt-[72px] transition-[padding] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none " +
          (collapsed ? "lg:pl-[72px]" : "lg:pl-[232px]")
        }
      >
        <header
          className={
            "fixed inset-x-0 top-0 z-40 flex h-[72px] items-center justify-between gap-3 border-b border-line bg-surface px-4 transition-[left] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:px-7 " +
            (collapsed ? "lg:left-[72px]" : "lg:left-[232px]")
          }
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => setMenuOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink lg:hidden"
            >
              <Icon name="menu" />
            </button>
            <span className="text-base font-semibold tracking-tight text-ink">
              Scheduling system
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <NavLink
              to="/notifications"
              className="relative grid size-11 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:bg-wash hover:text-secondary"
              aria-label={
                unread.data === undefined
                  ? "Notifications"
                  : "Notifications, " + unread.data + " unread"
              }
            >
              <Icon name="bell" />
              {unread.data !== undefined && unread.data > 0 && (
                <span className="absolute -top-1.5 -right-1 min-w-5 rounded-full border-2 border-surface bg-secondary px-1 text-center text-[10px] leading-4 font-semibold text-white">
                  {unread.data > 99 ? "99+" : unread.data}
                </span>
              )}
            </NavLink>
          </div>
        </header>
        <main
          id="main-content"
          ref={content}
          tabIndex={-1}
          aria-label={current?.label ?? "Workspace content"}
          className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 pt-7 pb-12 focus-visible:outline-none sm:px-7 sm:pt-9 lg:px-10"
        >
          <div key={location.pathname} className="motion-safe:animate-page-enter">
            <Outlet />
          </div>
        </main>
        <footer className="mx-4 border-t border-line py-5 text-xs text-muted sm:mx-7 lg:mx-10">
          Chronos · German University in Cairo<span className="mx-2 text-line">/</span>All schedule
          times in Cairo
        </footer>
      </div>
      {menuOpen && (
        <Dialog
          labelledBy="navigation-title"
          onClose={() => setMenuOpen(false)}
          className="max-w-sm"
        >
          <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
            <h2 id="navigation-title" tabIndex={-1} className="font-editorial text-2xl">
              Chronos
            </h2>
            <DialogClose
              type="button"
              className="grid size-11 place-items-center rounded-lg border border-line"
              aria-label="Close navigation"
            >
              <Icon name="close" />
            </DialogClose>
          </div>
          <Navigation items={items} onNavigate={() => setMenuOpen(false)} />
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold wrap-anywhere">{account.data?.name}</p>
              <p className="mt-1 text-xs text-muted">
                {account.data && humanize(account.data.role)}
              </p>
            </div>
            <LogoutButton />
          </div>
        </Dialog>
      )}
    </div>
  );
}
