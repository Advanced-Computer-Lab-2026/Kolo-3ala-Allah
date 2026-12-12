import { PendingWorkPage, ScheduleHistoryPage } from "../pages/schedules/ActivityPages";
import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router";
import { useAccount } from "../pages/accounts/session";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { glassButton } from "../shared/ui/styles";
import { RecentPlaceTracker, RouteMetadata } from "./RouteMetadata";
import { LoadingScreen, PageLoading } from "../shared/ui/LoadingScreen";

const SchedulingPreferencesPage = lazy(() =>
  import("../pages/advising/SchedulingPreferencesPage").then((m) => ({
    default: m.SchedulingPreferencesPage,
  })),
);

const HomePage = lazy(() =>
  import("../pages/home/HomePage").then((m) => ({ default: m.HomePage })),
);
const RequestHallPage = lazy(() =>
  import("../pages/rooms/HallRequestsPage").then((m) => ({ default: m.RequestHallPage })),
);
const HallRequestsPage = lazy(() =>
  import("../pages/rooms/HallRequestsPage").then((m) => ({ default: m.HallRequestsPage })),
);
const StaffHallRequestsPage = lazy(() =>
  import("../pages/rooms/HallRequestsPage").then((m) => ({ default: m.StaffHallRequestsPage })),
);
const ReserveRoomPage = lazy(() =>
  import("../pages/rooms/ReserveRoomPage").then((module) => ({ default: module.ReserveRoomPage })),
);
const RoomManagementPage = lazy(() =>
  import("../pages/rooms/RoomManagementPage").then((m) => ({ default: m.RoomManagementPage })),
);
const StaffReservationsPage = lazy(() =>
  import("../pages/rooms/StaffReservationsPage").then((m) => ({
    default: m.StaffReservationsPage,
  })),
);
const RoomClosuresPage = lazy(() =>
  import("../pages/rooms/RoomClosuresPage").then((m) => ({ default: m.RoomClosuresPage })),
);
const RoomPolicyPage = lazy(() =>
  import("../pages/rooms/RoomPolicyPage").then((m) => ({ default: m.RoomPolicyPage })),
);
const ClubsPage = lazy(() =>
  import("../pages/clubs/ClubsPage").then((m) => ({ default: m.ClubsPage })),
);
const MyReservationsPage = lazy(() =>
  import("../pages/rooms/MyReservationsPage").then((module) => ({
    default: module.MyReservationsPage,
  })),
);
const AuthPage = lazy(() =>
  import("../pages/accounts/AuthPage").then((m) => ({ default: m.AuthPage })),
);
const AuthShell = lazy(() =>
  import("../pages/accounts/AuthPage").then((m) => ({ default: m.AuthShell })),
);
const ProfilePage = lazy(() =>
  import("../pages/accounts/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);
const AiAgentsPage = lazy(() =>
  import("../pages/ai/AiAgentsPage").then((m) => ({ default: m.AiAgentsPage })),
);
const NotificationsPage = lazy(() =>
  import("../pages/notifications/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  })),
);
const RosterPage = lazy(() =>
  import("../pages/accounts/RosterPage").then((m) => ({ default: m.RosterPage })),
);
const AdvisorManagementPage = lazy(() =>
  import("../pages/accounts/AdvisorManagementPage").then((m) => ({
    default: m.AdvisorManagementPage,
  })),
);
const SchedulePage = lazy(() =>
  import("../pages/schedules/SchedulePage").then((m) => ({ default: m.SchedulePage })),
);
const OfferingsPage = lazy(() =>
  import("../pages/offerings/OfferingsPage").then((m) => ({ default: m.OfferingsPage })),
);
const SchedulesPage = lazy(() =>
  import("../pages/schedules/SchedulesPage").then((m) => ({ default: m.SchedulesPage })),
);
const TermsPage = lazy(() =>
  import("../pages/terms/TermsPage").then((m) => ({ default: m.TermsPage })),
);
const CoursesPage = lazy(() =>
  import("../pages/courses/CoursesPage").then((m) => ({ default: m.CoursesPage })),
);
const TranscriptPage = lazy(() =>
  import("../pages/transcripts/TranscriptPage").then((m) => ({ default: m.TranscriptPage })),
);
const RequestsPage = lazy(() =>
  import("../pages/requests/RequestsPage").then((m) => ({ default: m.RequestsPage })),
);
const StaffSlotChangeRequestsPage = lazy(() =>
  import("../pages/requests/StaffSlotChangeRequestsPage").then((m) => ({
    default: m.StaffSlotChangeRequestsPage,
  })),
);
const AdvisingStudentsPage = lazy(() =>
  import("../pages/advising/AdvisingStudentsPage").then((m) => ({
    default: m.AdvisingStudentsPage,
  })),
);
const AcademicHistoryPage = lazy(() =>
  import("../pages/advising/AcademicHistoryPage").then((m) => ({ default: m.AcademicHistoryPage })),
);
const MandatoryCourseRemovalRequestsPage = lazy(() =>
  import("../pages/advising/MandatoryCourseRemovalRequestsPage").then((m) => ({
    default: m.MandatoryCourseRemovalRequestsPage,
  })),
);
const GraduationPlanPage = lazy(() =>
  import("../pages/graduation/GraduationPlanPage").then((m) => ({
    default: m.GraduationPlanPage,
  })),
);
const GraduationPlansPage = lazy(() =>
  import("../pages/graduation/GraduationPlansPage").then((m) => ({
    default: m.GraduationPlansPage,
  })),
);
const MyGraduationPlanPage = lazy(() =>
  import("../pages/graduation/MyGraduationPlanPage").then((m) => ({
    default: m.MyGraduationPlanPage,
  })),
);
const WalletPage = lazy(() =>
  import("../pages/finance/WalletPage").then((m) => ({ default: m.WalletPage })),
);
const ExtraHoursSearchPage = lazy(() =>
  import("../pages/finance/ExtraHoursSearchPage").then((m) => ({
    default: m.ExtraHoursSearchPage,
  })),
);
const ExtraHoursFinancialRecordsPage = lazy(() =>
  import("../pages/finance/ExtraHoursFinancialRecordsPage").then((m) => ({
    default: m.ExtraHoursFinancialRecordsPage,
  })),
);
const ExtraHoursFinanceSummaryPage = lazy(() =>
  import("../pages/finance/ExtraHoursFinanceSummaryPage").then((m) => ({
    default: m.ExtraHoursFinanceSummaryPage,
  })),
);
const ExtraHoursFinancialRecordDetailPage = lazy(() =>
  import("../pages/finance/ExtraHoursFinancialRecordDetailPage").then((m) => ({
    default: m.ExtraHoursFinancialRecordDetailPage,
  })),
);
const StandardScheduleTemplatesPage = lazy(() =>
  import("../pages/schedules/StandardScheduleTemplatesPage").then((m) => ({
    default: m.StandardScheduleTemplatesPage,
  })),
);
const PrintSchedulePage = lazy(() =>
  import("../pages/schedules/PrintSchedulePage").then((m) => ({ default: m.PrintSchedulePage })),
);
const InsightsPage = lazy(() =>
  import("../pages/insights/InsightsPage").then((m) => ({ default: m.InsightsPage })),
);

/** Keeps the workspace shell on screen while a page's code loads. */
function PageSuspense() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Outlet />
    </Suspense>
  );
}

function RequireAccount() {
  const account = useAccount();
  const location = useLocation();
  if (account.isPending) return <LoadingScreen message="Checking your session…" />;
  if (account.isError)
    return (
      <main className="grid min-h-svh place-items-center bg-surface px-6 py-10 font-chronos text-ink">
        <button className={glassButton} onClick={() => account.refetch()}>
          Retry connection
        </button>
      </main>
    );
  if (!account.data)
    return (
      <Navigate
        to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  return <Outlet />;
}

function LegacyEventsRedirect() {
  const { eventId } = useParams();
  const account = useAccount().data;
  return (
    <Navigate
      replace
      to={
        account?.role === "advisor" ? `/rooms?events=${encodeURIComponent(eventId ?? "all")}` : "/"
      }
    />
  );
}

export function App() {
  return (
    <>
      <RouteMetadata />
      <RecentPlaceTracker />
      <Suspense fallback={<LoadingScreen message="Loading Chronos…" />}>
        <Routes>
          <Route element={<AuthShell />}>
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route path="/reset-password" element={<AuthPage key="reset" reset />} />
          </Route>
          <Route element={<RequireAccount />}>
            <Route path="/timetable/print" element={<PrintSchedulePage />} />
            <Route element={<WorkspaceLayout />}>
              <Route element={<PageSuspense />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/ai-agents" element={<AiAgentsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/rooms/halls" element={<RequestHallPage />} />
                <Route path="/events/:eventId?" element={<LegacyEventsRedirect />} />
                <Route path="/clubs" element={<ClubsPage />} />
                <Route path="/rooms/hall-requests" element={<HallRequestsPage />} />
                <Route path="/room-management/hall-requests" element={<StaffHallRequestsPage />} />
                <Route path="/rooms" element={<ReserveRoomPage />} />
                <Route path="/room-management" element={<RoomManagementPage />} />
                <Route path="/room-management/reservations" element={<StaffReservationsPage />} />
                <Route path="/room-management/closures" element={<RoomClosuresPage />} />
                <Route path="/room-management/policy" element={<RoomPolicyPage />} />
                <Route path="/rooms/reservations" element={<MyReservationsPage />} />
                <Route path="/roster" element={<RosterPage />} />
                <Route path="/insights" element={<InsightsPage />} />
                <Route path="/pending-work" element={<PendingWorkPage />} />
                <Route path="/schedule-history" element={<ScheduleHistoryPage />} />
                <Route path="/accounts/advisors" element={<AdvisorManagementPage />} />
                <Route path="/schedule" element={<SchedulePage />} />
                <Route path="/timetable" element={<SchedulesPage />} />
                <Route path="/transcript" element={<TranscriptPage />} />
                <Route path="/schedule-templates" element={<StandardScheduleTemplatesPage />} />
                <Route path="/offerings" element={<OfferingsPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/courses" element={<CoursesPage />} />
                <Route path="/requests" element={<RequestsPage />} />
                <Route path="/slot-change-requests" element={<StaffSlotChangeRequestsPage />} />
                <Route
                  path="/mandatory-course-removal-requests"
                  element={<MandatoryCourseRemovalRequestsPage />}
                />
                <Route path="/swaps" element={<RequestsPage />} />
                <Route path="/advising" element={<AdvisingStudentsPage />} />
                <Route path="/scheduling-preferences" element={<SchedulingPreferencesPage />} />
                <Route path="/academic-history" element={<AcademicHistoryPage />} />
                <Route path="/graduation-plan" element={<GraduationPlanPage />} />
                <Route path="/graduation-plans" element={<GraduationPlansPage />} />
                <Route path="/my-graduation-plan" element={<MyGraduationPlanPage />} />
                <Route path="/wallet" element={<WalletPage />} />
                <Route path="/extra-hours" element={<ExtraHoursSearchPage />} />
                <Route
                  path="/extra-hours/financial-records"
                  element={<ExtraHoursFinancialRecordsPage />}
                />
                <Route
                  path="/extra-hours/finance-summary"
                  element={<ExtraHoursFinanceSummaryPage />}
                />
                <Route
                  path="/extra-hours/financial-records/:requestId"
                  element={<ExtraHoursFinancialRecordDetailPage />}
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
