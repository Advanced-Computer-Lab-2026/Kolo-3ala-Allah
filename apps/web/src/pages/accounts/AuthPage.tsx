import { Navigate, useSearchParams } from "react-router";
import { safeReturnTo, useAccount } from "./session";
import { SignInForm } from "./components/SignInForm";
import { ResetPasswordForm } from "./components/ResetPasswordForm";

export { AuthShell } from "./components/AuthLayout";

export function AuthPage({ reset = false }: { reset?: boolean }) {
  const account = useAccount();
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get("returnTo"));
  if (account.data) return <Navigate to={returnTo} replace />;
  return reset ? (
    <ResetPasswordForm returnTo={returnTo} sessionPending={account.isPending} />
  ) : (
    <SignInForm returnTo={returnTo} sessionPending={account.isPending} />
  );
}
