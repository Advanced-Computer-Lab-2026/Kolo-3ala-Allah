import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { safeReturnTo, useAccount } from "./session";
import { notify } from "../../shared/ui/messages";
import "./auth.css";

const inputClasses =
  "w-full min-w-0 rounded-xl border border-ink/5 bg-white/70 py-3 text-sm leading-[22px] text-ink shadow-[0_1px_2px_#0000000d] transition-[background,box-shadow] duration-200 placeholder:text-[#46464b]/50 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-accent/40 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const tabClasses =
  "flex flex-1 items-center justify-center gap-1.5 rounded-[10px] p-2.5 text-[13px] font-semibold no-underline hover:text-black max-[380px]:gap-1 max-[380px]:text-[11px]";
const returnClasses =
  "mx-auto flex items-center justify-center gap-1.5 border-0 bg-transparent p-0 text-center text-[13px] font-semibold text-[#005ab7] no-underline hover:underline";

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
  const fieldClasses = `grid min-w-0 ${reset ? "gap-2.5" : "gap-1.5"}`;
  if (account.data) return <Navigate to={returnTo} replace />;
  return (
    <main
      className={`grid min-h-svh place-items-center bg-[radial-gradient(ellipse_at_20%_15%,#eaf0fb_0,transparent_45%),radial-gradient(ellipse_at_90%_90%,#e9edf3_0,transparent_45%),linear-gradient(#f7f9fd,#f7f9fd)] px-6 font-chronos text-[13px] leading-[1.3] text-ink max-[600px]:px-4 ${reset && sent ? "py-14 max-[600px]:py-8" : "py-10 max-[600px]:py-6"}`}
    >
      <section
        className={`relative isolate min-h-[656px] w-full rounded-[28px] border border-white/85 border-t-white/95 bg-[linear-gradient(160deg,#ffffffe6,#ffffffa6)] shadow-[0_24px_64px_-16px_#1520391a,inset_0_1px_0_white] backdrop-blur-[40px] before:absolute before:inset-x-[20%] before:top-0 before:h-px before:bg-linear-to-r before:from-transparent before:via-white before:to-transparent before:content-[''] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-3 [&_a:focus-visible]:outline-accent [&_button]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-60 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-3 [&_button:focus-visible]:outline-accent ${reset && sent ? "max-w-[520px] px-11 pt-12 pb-9 max-[600px]:px-7 max-[600px]:pt-9 max-[600px]:pb-7" : "max-w-[480px] px-10 pt-11 pb-8 max-[600px]:px-6 max-[600px]:pt-9 max-[600px]:pb-7"}`}
        aria-labelledby="auth-title"
      >
        <header className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-5 grid size-16 place-items-center rounded-[18px] shadow-[0_8px_20px_-8px_#11182766]">
            <img
              className="size-16 rounded-[18px] object-contain"
              src="/chronos-mark.svg"
              alt="Chronos"
              width="64"
              height="64"
            />
          </div>
          <h1 className="m-0 text-[32px] leading-10 font-bold tracking-[-0.04em]" id="auth-title">
            Chronos
          </h1>
          <p className="mt-1.5 max-w-96 text-[13px] leading-[18px] text-[#77767b]">
            Your university. Your time.
          </p>
        </header>
        <nav
          className={`flex gap-1 rounded-[14px] bg-[#eceef2]/70 p-1 ${reset ? "mb-9" : "mb-7"}`}
          aria-label="Account access"
        >
          <Link
            to={loginUrl}
            className={`${tabClasses} ${!reset ? "bg-white text-ink shadow-[0_1px_3px_#0000001a,0_1px_2px_#0000001a]" : "text-[#46464b]"}`}
            aria-current={!reset ? "page" : undefined}
          >
            <Icon name="key" className="text-base" />
            Sign In
          </Link>
          <Link
            to={resetUrl}
            className={`${tabClasses} ${reset ? "bg-white text-ink shadow-[0_1px_3px_#0000001a,0_1px_2px_#0000001a]" : "text-[#46464b]"}`}
            aria-current={reset ? "page" : undefined}
          >
            <Icon name="restart_alt" className="text-base" />
            Reset Password
          </Link>
        </nav>
        <form
          onSubmit={submit}
          className={`grid ${reset ? "gap-7 max-[600px]:gap-6" : "gap-[22px]"}`}
          noValidate
        >
          <div className={fieldClasses}>
            <label className="text-[13px] font-semibold" htmlFor="auth-email">
              GUC Email Address
            </label>
            <div className="relative flex items-center">
              <Icon
                name="mail"
                className="pointer-events-none absolute left-3.5 text-xl text-[#46464b]"
              />
              <input
                className={`${inputClasses} pr-3.5 pl-11`}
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
            </div>
            <div
              className="flex items-center justify-between gap-2 px-1 pt-0.5 text-[10px] text-[#46464b]"
              id="auth-email-help"
            >
              <span>Email domain</span>
              <div className="flex shrink-0 gap-2">
                <button
                  className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[#005ab7] hover:underline"
                  type="button"
                  disabled={busy || sent}
                  aria-pressed={studentEmail}
                  onClick={() => selectDomain(true)}
                >
                  Student
                </button>
                <span>•</span>
                <button
                  className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[#005ab7] hover:underline"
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
            <div className={fieldClasses}>
              <div className="flex items-center justify-between gap-3">
                <label className="text-[13px] font-semibold" htmlFor="auth-password">
                  Password
                </label>
                <Link
                  className="text-[11px] text-[#46464b] no-underline hover:underline"
                  to={resetUrl}
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <Icon
                  name="lock"
                  className="pointer-events-none absolute left-3.5 text-xl text-[#46464b]"
                />
                <input
                  className={`${inputClasses} px-11`}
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
                  className="absolute right-2.5 grid place-items-center border-0 bg-transparent p-1 text-[#46464b]"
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
          <button
            type="submit"
            className={`flex w-full items-center justify-center gap-2 rounded-xl border-0 bg-black px-5 py-3.5 text-sm leading-[22px] font-semibold text-white shadow-[0_4px_12px_#00000014] transition-colors duration-200 hover:bg-[#1a1b21] ${reset ? "mt-2" : ""}`}
            disabled={busy || account.isPending}
          >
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
        {reset && (
          <Link className={`${returnClasses} mt-7`} to={loginUrl}>
            <Icon name="arrow_back" className="text-base" />
            Return to Sign In
          </Link>
        )}
        <footer
          className={`flex flex-col items-center gap-1 border-t border-ink/4 pt-6 text-center text-[11px] font-medium text-[#77767b] ${reset ? "mt-9" : "mt-7"}`}
        >
          <p className="m-0">German University in Cairo</p>
        </footer>
      </section>
    </main>
  );
}

function Icon({ name, className = "text-xl" }: { name: string; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 font-symbols leading-none font-normal tracking-normal whitespace-nowrap not-italic normal-case [font-feature-settings:'liga'] ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
