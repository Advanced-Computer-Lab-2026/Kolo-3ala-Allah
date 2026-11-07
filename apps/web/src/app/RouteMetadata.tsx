import { useEffect } from "react";
import { useLocation } from "react-router";

const titles: Record<string, string> = {
  "/": "Home",
  "/login": "Sign in",
  "/reset-password": "Reset password",
  "/profile": "My profile",
  "/notifications": "Notifications",
  "/roster": "Students",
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
  "/swaps": "Schedule swaps",
  "/advising": "Advisees",
  "/academic-history": "Academic history",
  "/wallet": "Wallet",
  "/extra-hours": "Extra hours",
  "/extra-hours/financial-records": "Extra-hours financial records",
  "/scheduling-preferences": "Scheduling preferences",
};

export function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = (titles[pathname] ?? "Workspace") + " | Chronos";
  }, [pathname]);
  return null;
}
