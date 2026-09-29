import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { HomePage } from "../pages/home/HomePage";
import { AuthPage } from "../pages/accounts/AuthPage";
import { useAccount } from "../pages/accounts/session";
import { LogoutButton } from "../pages/accounts/LogoutButton";

function RequireAccount() {
  const account = useAccount();
  const location = useLocation();
  if (account.isPending) return <p role="status">Checking your session…</p>;
  if (account.isError)
    return (
      <main className="auth-screen">
        <button className="auth-submit" style={{ width: "auto" }} onClick={() => account.refetch()}>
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
  return (
    <>
      <div className="account-actions">
        <LogoutButton />
      </div>
      <Outlet />
    </>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/reset-password" element={<AuthPage key="reset" reset />} />
      <Route element={<RequireAccount />}>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
