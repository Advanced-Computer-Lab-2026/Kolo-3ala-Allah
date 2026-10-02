import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { SymbolIcon as Icon } from "./SymbolIcon";
import { inputClasses, submitClasses } from "./auth-styles";
import { AuthLayout } from "./AuthLayout";
import { GucEmailField } from "./GucEmailField";
import { useSignIn } from "../auth-mutations";
import { validateAuthForm } from "../form-validation";

export function SignInForm({
  returnTo,
  sessionPending,
}: {
  returnTo: string;
  sessionPending: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const signIn = useSignIn(returnTo);
  const busy = signIn.isPending;
  const resetUrl = `/reset-password?returnTo=${encodeURIComponent(returnTo)}`;
  const fieldClasses = "grid min-w-0 gap-1.5";
  function submit(event: FormEvent<HTMLFormElement>) {
    if (validateAuthForm(event) && !busy) signIn.mutate({ email, password });
  }
  return (
    <AuthLayout returnTo={returnTo}>
      <form onSubmit={submit} className="grid gap-[22px]" noValidate>
        <GucEmailField email={email} setEmail={setEmail} disabled={busy} />

        <div className={fieldClasses}>
          <div className="flex items-center justify-between gap-3">
            <label className="text-[13px] font-semibold" htmlFor="auth-password">
              Password
            </label>
            <Link className="text-[11px] text-[#46464b] no-underline hover:underline" to={resetUrl}>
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
        <button type="submit" className={submitClasses} disabled={busy || sessionPending}>
          {busy ? "Please wait…" : "Sign In"}
          <Icon name="arrow_forward" />
        </button>
      </form>
    </AuthLayout>
  );
}
