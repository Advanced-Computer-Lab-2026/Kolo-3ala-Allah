import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { LogoutButton } from "../pages/accounts/LogoutButton";
import { useAccount } from "../pages/accounts/session";
import { humanize } from "../shared/ui/labels";
import { Icon } from "../shared/ui/Icon";
import { useUnreadNotificationCount } from "../shared/api/notifications";
import { Dialog, DialogClose } from "../shared/ui/Dialog";
import { useCairoClock } from "../shared/ui/useCairoClock";
import { usePageEntrance } from "./usePageEntrance";
import { FeatureSearch, SearchBar, SearchTrigger } from "./search/FeatureSearch";

/** The current Cairo time in the header; schedule times across the app are in Cairo. */
function CairoTime() {
  const seconds = useCairoClock();
  const time = new Date(seconds * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <p className="hidden items-center gap-2 text-xs text-muted sm:flex">
      <span className="font-semibold tracking-[0.14em] uppercase">Cairo</span>
      <span className="font-semibold text-ink tabular-nums">
        {pad(time.getUTCHours())}
        <span className={seconds % 2 === 0 ? "opacity-100" : "opacity-30"}>:</span>
        {pad(time.getUTCMinutes())}
      </span>
    </p>
  );
}

type NavigationItem = {
  to: string;
  label: string;
  icon: Parameters<typeof Icon>[0]["name"];
  group: string;
};
export function workspaceNavigation(role?: string, clubHead = false): NavigationItem[] {
  const items: NavigationItem[] = [{ to: "/", label: "Home", icon: "home", group: "Workspace" }];
  const student = role === "normal-student" || role === "advising-student";
  items.push({
    to: "/timetable",
    label: "Timetable",
    icon: "calendar",
    group: student ? "My studies" : "Academic work",
  });
  if (student || role === "advisor")
    items.push(
      { to: "/rooms", label: "Reserve a room", icon: "location", group: "Campus" },
      { to: "/rooms/reservations", label: "My reservations", icon: "calendar", group: "Campus" },
    );
  if (clubHead)
    items.push(
      { to: "/rooms/halls", label: "Request a hall", icon: "location", group: "Campus" },
      { to: "/rooms/hall-requests", label: "My hall requests", icon: "calendar", group: "Campus" },
    );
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
  if (role === "advisor")
    items.push({ to: "/events", label: "Events", icon: "calendar", group: "Campus" });
  if (["advisor", "coordinator", "administrator"].includes(role ?? ""))
    items.push(
      { to: "/roster", label: "Students", icon: "users", group: "Academic work" },
      { to: "/insights", label: "Academic insights", icon: "sparkles", group: "Academic work" },
    );
  if (role === "coordinator")
    items.push({
      to: "/pending-work",
      label: "Pending work",
      icon: "list",
      group: "Academic work",
    });
  if (role === "coordinator" || role === "administrator")
    items.push(
      {
        to: "/room-management/hall-requests",
        label: "Hall requests",
        icon: "location",
        group: "Campus",
      },
      { to: "/room-management", label: "Rooms", icon: "location", group: "Campus" },
      {
        to: "/room-management/reservations",
        label: "Room reservations",
        icon: "calendar",
        group: "Campus",
      },
    );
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
      { to: "/clubs", label: "Clubs", icon: "users", group: "Administration" },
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
    items.push(
      {
        to: "/extra-hours/financial-records",
        label: "Extra-hours records",
        icon: "wallet",
        group: "Academic work",
      },
      {
        to: "/extra-hours/finance-summary",
        label: "Extra-hours finance summary",
        icon: "list",
        group: "Academic work",
      },
    );
  // The profile is reached from the account menu in the top bar, not the sidebar.
  return items;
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
  const { pathname } = useLocation();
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
                    // Match exactly when another destination lives under this path,
                    // so /extra-hours stays inactive on /extra-hours/financial-records.
                    end={
                      item.to === "/room-management"
                        ? pathname.startsWith("/room-management/reservations") ||
                          pathname.startsWith("/room-management/hall-requests")
                        : item.to === "/" ||
                          items.some((other) => other.to.startsWith(`${item.to}/`))
                    }
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={
                      "flex h-11 w-full items-center rounded-lg px-3 text-sm font-medium text-muted transition-[gap,background-color,color,transform] duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none [&_svg]:shrink-0 hover:bg-wash hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:text-white aria-[current=page]:hover:bg-secondary aria-[current=page]:hover:text-white " +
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

/** First letter of the account name, shown in the avatar. */
function initialOf(name: string | undefined) {
  return name?.trim().charAt(0).toUpperCase() || "?";
}

/** Profile circle in the top bar; opens the account menu (profile and sign out). */
function AccountMenu({ name, role }: { name: string | undefined; role: string | undefined }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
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
        className="group grid size-11 place-items-center rounded-full transition-transform duration-150 ease-out active:scale-[0.92]"
      >
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-full bg-accent text-base font-semibold text-white shadow-[0_1px_2px_#11554f33] ring-0 ring-accent/25 transition-[background-color,box-shadow] duration-200 ease-out group-hover:bg-secondary group-hover:ring-4 group-aria-expanded:bg-secondary group-aria-expanded:ring-4"
        >
          {initialOf(name)}
        </span>
      </button>
      {open && (
        <div className="absolute top-full right-0 z-40 mt-2 w-64 origin-top-right rounded-xl border border-line bg-white p-1.5 shadow-[0_12px_32px_-12px_#202c3940] motion-safe:animate-pop-in">
          <div className="flex items-center gap-3 border-b border-line px-2.5 pt-2 pb-3">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-wash text-sm font-semibold text-secondary"
            >
              {initialOf(name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {name ?? "University account"}
              </p>
              {role && <p className="mt-0.5 text-xs text-muted">{humanize(role)}</p>}
            </div>
          </div>
          <div className="grid gap-0.5 pt-1.5">
            <NavLink
              to="/profile"
              className="group/item flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted transition-[color,background-color] duration-150 hover:bg-wash hover:text-ink aria-[current=page]:text-secondary"
            >
              <Icon
                name="person"
                className="shrink-0 transition-transform duration-200 ease-out group-hover/item:scale-110"
              />
              My profile
            </NavLink>
            <LogoutButton />
          </div>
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialMode, setSearchInitialMode] = useState<"search" | "ai">("search");
  const [collapsed, setCollapsed] = useState(false);
  const content = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  usePageEntrance(page, location.pathname);
  const firstLoad = useRef(true);
  const clubHead = Boolean(account.data?.clubHead);
  const items = workspaceNavigation(account.data?.role, clubHead);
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
          className="absolute top-5 -right-3 grid size-6 place-items-center rounded-full border border-line bg-white text-muted shadow-sm transition-[color,border-color,transform] duration-150 hover:border-accent hover:text-secondary active:scale-90"
        >
          <Icon
            name="chevronLeft"
            className={
              "transition-transform duration-300 ease-[var(--ease-move)] " +
              (collapsed ? "rotate-180" : "rotate-0")
            }
          />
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
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path
                d="M12 6v6l4 2"
                className="[transform-origin:12px_12px] motion-safe:animate-clock-sweep"
              />
            </svg>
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
      </aside>
      <div
        className={
          "flex min-h-svh min-w-0 flex-col pt-[72px] transition-none duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:lg:transition-[padding] " +
          (collapsed ? "lg:pl-[72px]" : "lg:pl-[232px]")
        }
      >
        <header
          className={
            "fixed inset-x-0 top-0 z-40 flex h-[72px] items-center justify-between gap-3 border-b border-line bg-surface px-4 transition-none duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-7 motion-safe:lg:transition-[left] " +
            (collapsed ? "lg:left-[72px]" : "lg:left-[232px]")
          }
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:min-w-max sm:basis-0">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => setMenuOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink transition-[background-color,transform] duration-150 hover:bg-wash active:scale-[0.94] lg:hidden"
            >
              <Icon name="menu" />
            </button>
            <span className="min-w-0 text-base leading-tight font-semibold tracking-tight text-ink sm:shrink-0">
              Scheduling system
            </span>
          </div>
          <div className="hidden w-full min-w-0 max-w-xs sm:block lg:max-w-sm xl:max-w-md">
            <SearchBar
              open={searchOpen}
              onOpen={() => {
                setSearchInitialMode("search");
                setSearchOpen(true);
              }}
              onOpenAi={() => {
                setSearchInitialMode("ai");
                setSearchOpen(true);
              }}
            />
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 sm:flex-1 sm:basis-0 sm:gap-4">
            <CairoTime />
            <NavLink
              to="/notifications"
              className="group relative grid size-11 place-items-center rounded-lg border border-line bg-white text-muted transition-[color,background-color,border-color,transform] duration-150 hover:border-accent/50 hover:bg-wash hover:text-secondary active:scale-[0.94] aria-[current=page]:border-accent aria-[current=page]:text-secondary"
              aria-label={
                unread.data === undefined
                  ? "Notifications"
                  : "Notifications, " + unread.data + " unread"
              }
            >
              {/* Distinct key prefixes: remount for badge/bell animation without sibling key collisions
                  when the unread count (3, 4, …) would otherwise be used as both keys. */}
              <span
                key={`notifications-bell-${unread.data ?? 0}`}
                className="grid origin-top place-items-center transition-transform duration-200 ease-out group-hover:rotate-[14deg] motion-safe:animate-bell-ring"
              >
                <Icon name="bell" />
              </span>
              {unread.data !== undefined && unread.data > 0 && (
                <span
                  key={`notifications-badge-${unread.data}`}
                  className="absolute -top-1.5 -right-1 min-w-5 rounded-full border-2 border-surface bg-secondary px-1 text-center text-[10px] leading-4 font-semibold text-white tabular-nums motion-safe:animate-badge-pop"
                >
                  {unread.data > 99 ? "99+" : unread.data}
                </span>
              )}
            </NavLink>
            <AccountMenu
              name={account.data?.name}
              role={clubHead ? "club head" : account.data?.role}
            />
          </div>
        </header>
        <main
          id="main-content"
          ref={content}
          tabIndex={-1}
          aria-label={current?.label ?? "Workspace content"}
          className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 pt-7 pb-12 focus-visible:outline-none sm:px-7 sm:pt-9 lg:px-10"
        >
          <div key={location.pathname} ref={page}>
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
              className="grid size-11 place-items-center rounded-lg border border-line transition-[background-color,transform] duration-150 hover:bg-wash active:scale-[0.94]"
              aria-label="Close navigation"
            >
              <Icon name="close" />
            </DialogClose>
          </div>
          <div className="mb-6 sm:hidden">
            <SearchTrigger
              open={searchOpen}
              onOpen={() => {
                // Close the menu in the same update; search then returns focus to the
                // menu button when it closes.
                setMenuOpen(false);
                setSearchOpen(true);
              }}
            />
          </div>
          <Navigation items={items} onNavigate={() => setMenuOpen(false)} />
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold wrap-anywhere">{account.data?.name}</p>
              <p className="mt-1 text-xs text-muted">
                {account.data && (clubHead ? "Club head" : humanize(account.data.role))}
              </p>
            </div>
            <LogoutButton />
          </div>
        </Dialog>
      )}
      <FeatureSearch
        role={account.data?.role}
        navigation={items}
        open={searchOpen}
        initialMode={searchInitialMode}
        onOpenChange={(nextOpen) => {
          setSearchOpen(nextOpen);
          if (!nextOpen) setSearchInitialMode("search");
        }}
      />
    </div>
  );
}
