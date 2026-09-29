import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { safeReturnTo, useAccount } from "./session";
import { notify } from "../../shared/ui/messages";
import "./auth.css";

export function AuthPage({ reset = false }: { reset?: boolean }) {
  const account = useAccount();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [studentEmail, setStudentEmail] = useState(true);
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!event.currentTarget.checkValidity()) {
      const invalid = event.currentTarget.querySelector<HTMLInputElement>(":invalid");
      notify.error(invalid?.validationMessage ?? "Please check the form fields.");
      invalid?.focus();
      return;
    }
    setBusy(true);
    const normalizedEmail = email.trim().toLowerCase();
    try {
      if (!/^[^@\s]+@(student\.)?guc\.edu\.eg$/.test(normalizedEmail))
        throw new Error("Enter your GUC email address.");
      if (!reset) {
        const result = await apiClient.POST("/api/auth/sign-in/email", {
          body: { email: normalizedEmail, password },
        });
        if (!result.response.ok)
          throw new Error(
            result.response.status === 429
              ? "Too many attempts. Please wait a minute."
              : "Incorrect email or password, or your account is inactive.",
          );
        await cache.invalidateQueries({ queryKey: ["account"] });
        navigate(returnTo, { replace: true });
      } else if (!sent) {
        const result = await apiClient.POST("/api/auth/email-otp/request-password-reset", {
          body: { email: normalizedEmail },
        });
        if (!result.response.ok) throw new Error("Could not send a code. Please try again later.");
        setSent(true);
        notify.info(
          "If an active account exists, a code has been sent to your GUC email. It expires in 5 minutes.",
        );
      } else {
        if (password !== confirmPassword) throw new Error("The passwords do not match.");
        const result = await apiClient.POST("/api/auth/email-otp/reset-password", {
          body: { email: normalizedEmail, otp, password },
        });
        if (!result.response.ok)
          throw new Error("The code is invalid or expired. Request a new code and try again.");
        setSent(false);
        setPassword("");
        setConfirmPassword("");
        setOtp("");
        notify.success("Password reset. Sign in with your new password.");
        navigate(`/login?returnTo=${encodeURIComponent(returnTo)}`, { replace: true });
      }
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const loginUrl = `/login?returnTo=${encodeURIComponent(returnTo)}`;
  const resetUrl = `/reset-password?returnTo=${encodeURIComponent(returnTo)}`;
  const domain = studentEmail ? "@student.guc.edu.eg" : "@guc.edu.eg";
  function selectDomain(student: boolean) {
    setStudentEmail(student);
    if (email) setEmail(email.split("@")[0] + (student ? "@student.guc.edu.eg" : "@guc.edu.eg"));
  }
  if (account.data) return <Navigate to={returnTo} replace />;
  return (
    <main
      className={`auth-screen${reset ? " auth-screen--reset" : ""}${reset && sent ? " auth-screen--otp" : ""}`}
    >
      <section className="auth-card" aria-labelledby="auth-title">
        <header className="auth-header">
          <div className="auth-logo">
            <img src="/chronos-mark.svg" alt="Chronos" width="64" height="64" />
          </div>
          <h1 id="auth-title">Chronos</h1>
          <p>Your university. Your time.</p>
        </header>
        <nav className="auth-tabs" aria-label="Account access">
          <Link
            to={loginUrl}
            className={!reset ? "is-active" : ""}
            aria-current={!reset ? "page" : undefined}
          >
            <Icon name="key" />
            Sign In
          </Link>
          <Link
            to={resetUrl}
            className={reset ? "is-active" : ""}
            aria-current={reset ? "page" : undefined}
          >
            <Icon name="restart_alt" />
            Reset Password
          </Link>
        </nav>
        <form onSubmit={submit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="auth-email">GUC Email Address</label>
            <div className="auth-input-wrap">
              <Icon name="mail" />
              <input
                id="auth-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                disabled={busy || sent}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (event.target.value.includes("@"))
                    setStudentEmail(event.target.value.toLowerCase().includes("@student."));
                }}
                placeholder={`identifier${domain}`}
              />
              <span className="auth-domain">{domain}</span>
            </div>
            <div className="auth-email-help" id="auth-email-help">
              <span>Email domain</span>
              <div>
                <button
                  type="button"
                  disabled={busy || sent}
                  aria-pressed={studentEmail}
                  onClick={() => selectDomain(true)}
                >
                  Student
                </button>
                <span>•</span>
                <button
                  type="button"
                  disabled={busy || sent}
                  aria-pressed={!studentEmail}
                  onClick={() => selectDomain(false)}
                >
                  Staff / Faculty
                </button>
              </div>
            </div>
          </div>
          {!reset && (
            <div className="auth-field">
              <div className="auth-field-heading">
                <label htmlFor="auth-password">Password</label>
                <Link to={resetUrl}>Forgot password?</Link>
              </div>
              <div className="auth-input-wrap">
                <Icon name="lock" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  minLength={1}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  <Icon name={showPassword ? "visibility_off" : "visibility"} />
                </button>
              </div>
            </div>
          )}
          {reset && sent && (
            <>
              <div className="auth-field">
                <label htmlFor="auth-otp">6-Digit GUC Verification Code</label>
                <div className="auth-otp">
                  <div className="auth-otp-slots" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => (
                      <span
                        key={index}
                        className={index === Math.min(otp.length, 5) ? "is-current" : ""}
                      >
                        {otp[index] || "•"}
                      </span>
                    ))}
                  </div>
                  <input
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
              <div className="auth-password-grid">
                <div className="auth-field">
                  <label htmlFor="auth-new-password">New Password</label>
                  <input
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
                <div className="auth-field">
                  <label htmlFor="auth-confirm-password">Confirm Password</label>
                  <input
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
          <button type="submit" className="auth-submit" disabled={busy || account.isPending}>
            {busy
              ? "Please wait…"
              : reset
                ? sent
                  ? "Save New Password"
                  : "Send reset code"
                : "Sign In"}
            <Icon name={reset && sent ? "check_circle" : "arrow_forward"} />
          </button>
        </form>
        {reset && sent && (
          <button
            className="auth-link"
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
        {reset && (
          <Link className="auth-return" to={loginUrl}>
            <Icon name="arrow_back" />
            Return to Sign In
          </Link>
        )}
        <footer className="auth-footer">
          <p>German University in Cairo</p>
        </footer>
      </section>
    </main>
  );
}

function Icon({ name }: { name: string }) {
  return (
    <span className="auth-icon" aria-hidden="true">
      {name}
    </span>
  );
}
