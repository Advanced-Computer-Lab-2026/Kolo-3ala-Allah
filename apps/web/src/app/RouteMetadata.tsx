import { useEffect } from "react";
import { useLocation } from "react-router";

const titles: Record<string, string> = {
  "/": "Home",
  "/login": "Sign in",
  "/reset-password": "Reset password",
  "/profile": "My profile",
  "/notifications": "Notifications",
  "/roster": "Students",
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
  "/swaps": "Schedule swaps",
  "/advising": "Advisees",
  "/academic-history": "Academic history",
  "/wallet": "Wallet",
  "/scheduling-preferences": "Scheduling preferences",
};

export function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = (titles[pathname] ?? "Workspace") + " | Chronos";
  }, [pathname]);
  return null;
}
