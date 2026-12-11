import { useEffect } from "react";
import { useLocation } from "react-router";
import { useAccount } from "../pages/accounts/session";
import { rememberPlace } from "../shared/recent-students";

const titles: Record<string, string> = {
  "/": "Home",
  "/login": "Sign in",
  "/reset-password": "Reset password",
  "/profile": "My profile",
  "/ai-agents": "Connect an AI agent",
  "/notifications": "Notifications",
  "/events": "Events",
  "/rooms/halls": "Request a hall",
  "/rooms/hall-requests": "My hall requests",
  "/room-management/hall-requests": "Hall approval requests",
  "/rooms": "Reserve a room",
  "/rooms/reservations": "My reservations",
  "/room-management": "Manage rooms",
  "/room-management/reservations": "Room reservations",
  "/room-management/closures": "Room closures",
  "/room-management/policy": "Room booking limits",
  "/roster": "Students",
  "/insights": "Academic insights",
  "/pending-work": "Pending work",
  "/schedule-history": "Schedule activity history",
  "/accounts/advisors": "Advisor management",
  "/schedule": "Registered schedule",
  "/timetable": "Timetable",
  "/timetable/print": "Print timetable",
  "/transcript": "Transcript",
  "/schedule-templates": "Schedule templates",
  "/offerings": "Course offerings",
  "/terms": "Academic terms",
  "/courses": "Course catalogue",
  "/requests": "Schedule swaps",
  "/slot-change-requests": "Slot-change requests",
  "/mandatory-course-removal-requests": "Mandatory-course removal requests",
  "/swaps": "Schedule swaps",
  "/advising": "Advisees",
  "/academic-history": "Academic history",
  "/my-graduation-plan": "Graduation plan",
  "/wallet": "Wallet",
  "/extra-hours": "Extra hours",
  "/extra-hours/financial-records": "Extra-hours financial records",
  "/extra-hours/finance-summary": "Extra-hours finance summary",
  "/scheduling-preferences": "Scheduling preferences",
};

export function titleFor(pathname: string) {
  if (/^\/events\/[a-f\d]{24}$/i.test(pathname)) return "Event details";
  if (/^\/extra-hours\/financial-records\/[a-f\d]{24}$/i.test(pathname)) {
    return "Extra-hours financial record";
  }
  return titles[pathname] ?? "Workspace";
}

export function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${titleFor(pathname)} | Chronos`;
  }, [pathname]);
  return null;
}

/** Paths that are not a place to return to: the entry points and the print view. */
const notPlaces = new Set(["/", "/login", "/reset-password", "/timetable/print"]);

/**
 * Remembers each workspace page with its filters, so Home can offer a way back.
 * Waits for the URL to settle so typing in a filter does not record every keystroke.
 */
export function RecentPlaceTracker() {
  const { pathname, search } = useLocation();
  const userId = useAccount().data?.id;
  useEffect(() => {
    if (!userId || notPlaces.has(pathname) || titleFor(pathname) === "Workspace") return;
    const params = new URLSearchParams(search);
    const studentUserId = params.get("student") ?? params.get("studentUserId") ?? undefined;
    const timer = setTimeout(
      () =>
        rememberPlace(userId, {
          path: pathname + search,
          kind: "page",
          ...(studentUserId ? { studentUserId } : {}),
        }),
      800,
    );
    return () => clearTimeout(timer);
  }, [userId, pathname, search]);
  return null;
}
