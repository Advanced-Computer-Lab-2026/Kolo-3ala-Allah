import { SchedulingPreferencesPage } from "../pages/advising/SchedulingPreferencesPage";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { HomePage } from "../pages/home/HomePage";
import { AuthPage } from "../pages/accounts/AuthPage";
import { useAccount } from "../pages/accounts/session";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { ProfilePage } from "../pages/accounts/ProfilePage";
import { NotificationsPage } from "../pages/notifications/NotificationsPage";
import { glassButton } from "../shared/ui/styles";

import { RosterPage } from "../pages/accounts/RosterPage";
import { SchedulePage } from "../pages/schedules/SchedulePage";
import { OfferingsPage } from "../pages/offerings/OfferingsPage";
import { SchedulesPage } from "../pages/schedules/SchedulesPage";
import { TermsPage } from "../pages/terms/TermsPage";
import { CoursesPage } from "../pages/courses/CoursesPage";
import { TranscriptPage } from "../pages/transcripts/TranscriptPage";
import { RequestsPage } from "../pages/requests/RequestsPage";
import { AdvisingStudentsPage } from "../pages/advising/AdvisingStudentsPage";
import { AcademicHistoryPage } from "../pages/advising/AcademicHistoryPage";
import { WalletPage } from "../pages/finance/WalletPage";
import { StandardScheduleTemplatesPage } from "../pages/schedules/StandardScheduleTemplatesPage";
import { PrintSchedulePage } from "../pages/schedules/PrintSchedulePage";

function RequireAccount() {
  const account = useAccount();
  const location = useLocation();
  if (account.isPending)
    return (
      <p className="p-6" role="status">
        Checking your session…
      </p>
    );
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

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/reset-password" element={<AuthPage key="reset" reset />} />
      <Route element={<RequireAccount />}>
        <Route path="/timetable/print" element={<PrintSchedulePage />} />
        <Route element={<WorkspaceLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/roster" element={<RosterPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/timetable" element={<SchedulesPage />} />
          <Route path="/transcript" element={<TranscriptPage />} />
          <Route path="/schedule-templates" element={<StandardScheduleTemplatesPage />} />
          <Route path="/offerings" element={<OfferingsPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/swaps" element={<RequestsPage />} />
          <Route path="/advising" element={<AdvisingStudentsPage />} />
          <Route path="/scheduling-preferences" element={<SchedulingPreferencesPage />} />
          <Route path="/academic-history" element={<AcademicHistoryPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
