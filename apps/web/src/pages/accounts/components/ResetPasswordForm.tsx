import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { SymbolIcon as Icon } from "./SymbolIcon";
import { inputClasses, returnClasses, submitClasses } from "./auth-styles";
import { AuthLayout } from "./AuthLayout";
import { GucEmailField } from "./GucEmailField";
import { useRequestResetCode, useResetPassword } from "../auth-mutations";
import { validateAuthForm } from "../form-validation";
import { notify } from "../../../shared/ui/messages";

export function ResetPasswordForm({
  returnTo,
  sessionPending,
}: {
  returnTo: string;
  sessionPending: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const requestCode = useRequestResetCode();
  const resetPassword = useResetPassword(returnTo);
  const busy = requestCode.isPending || resetPassword.isPending;
  const fieldClasses = "grid min-w-0 gap-2.5";
  const loginUrl = `/login?returnTo=${encodeURIComponent(returnTo)}`;
  function submit(event: FormEvent<HTMLFormElement>) {
    if (!validateAuthForm(event) || busy) return;
    if (!sent) requestCode.mutate(email, { onSuccess: () => setSent(true) });
    else if (password !== confirmPassword) notify.error("The passwords do not match.");
    else resetPassword.mutate({ email, otp, password });
  }
  return (
    <AuthLayout reset sent={sent} returnTo={returnTo}>
      <form onSubmit={submit} className="grid gap-7 max-[600px]:gap-6" noValidate>
        <GucEmailField email={email} setEmail={setEmail} disabled={busy || sent} reset />
        {sent && (
          <>
            <div className={fieldClasses}>
              <label className="text-[13px] font-semibold" htmlFor="auth-otp">
                6-Digit GUC Verification Code
              </label>
              <div className="group relative">
                <div className="grid grid-cols-6 gap-2" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, index) => (
                    <span
                      key={index}
                      className={`grid h-12 place-items-center rounded-xl bg-white text-xl font-semibold text-ink shadow-[0_1px_2px_#0000000d] ${index === Math.min(otp.length, 5) ? "group-focus-within:outline-2 group-focus-within:outline-accent/40 group-focus-within:outline-offset-2" : ""}`}
                    >
                      {otp[index] || "•"}
                    </span>
                  ))}
                </div>
                <input
                  className="absolute inset-0 size-full cursor-text opacity-0"
                  id="auth-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 max-[380px]:grid-cols-1">
              <div className={fieldClasses}>
                <label className="text-[13px] font-semibold" htmlFor="auth-new-password">
                  New Password
                </label>
                <input
                  className={`${inputClasses} px-3.5`}
                  id="auth-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Min. 8 characters"
                />
              </div>
              <div className={fieldClasses}>
                <label className="text-[13px] font-semibold" htmlFor="auth-confirm-password">
                  Confirm Password
                </label>
                <input
                  className={`${inputClasses} px-3.5`}
                  id="auth-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat password"
                />
              </div>
            </div>
          </>
        )}
        <button type="submit" className={`${submitClasses} mt-2`} disabled={busy || sessionPending}>
          {busy ? "Please wait…" : sent ? "Save New Password" : "Send reset code"}
          <Icon name={sent ? "check_circle" : "arrow_forward"} />
        </button>
      </form>
      {sent && (
        <button
          className={`${returnClasses} mt-7`}
          type="button"
          disabled={busy}
          onClick={() => {
            setSent(false);
            setOtp("");
          }}
        >
          Request a new code or change email
        </button>
      )}

      <Link className={`${returnClasses} mt-7`} to={loginUrl}>
        <Icon name="arrow_back" className="text-base" />
        Return to Sign In
      </Link>
    </AuthLayout>
  );
}
