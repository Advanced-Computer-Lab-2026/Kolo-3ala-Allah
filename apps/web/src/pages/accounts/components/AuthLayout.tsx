import type { ReactNode } from "react";
import { Icon } from "../../../shared/ui/Icon";

export function AuthLayout({
  reset = false,
  sent = false,
  children,
}: {
  reset?: boolean;
  sent?: boolean;
  returnTo: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-svh bg-surface font-chronos text-ink lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
      <aside className="hidden flex-col bg-ink px-10 py-8 text-white lg:flex xl:px-16">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg border border-white/25">
            <Icon name="clock" />
          </span>
          <span className="font-editorial text-3xl tracking-tight">Chronos</span>
        </div>
        <div className="my-auto py-16">
          <h2 className="max-w-sm text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
            University schedule management
          </h2>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-[#d3dcd9]">
            Access your timetable, academic records and advising tools with your university account.
          </p>
        </div>
        <p className="text-sm text-[#d3dcd9]">German University in Cairo</p>
      </aside>
      <div className="flex min-w-0 flex-col px-5 py-6 sm:px-10 sm:py-8">
        <div className="mx-auto flex w-full max-w-[420px] items-center gap-2.5 lg:hidden">
          <Icon name="clock" />
          <span className="font-editorial text-2xl">Chronos</span>
        </div>
        <div className="flex flex-1 items-start py-10 sm:items-center sm:py-12">
          <section className="mx-auto w-full max-w-[420px]" aria-labelledby="auth-title">
            <h1 className="text-3xl leading-tight font-semibold tracking-tight" id="auth-title">
              {reset ? (sent ? "Check your email" : "Reset your password") : "Sign in"}
            </h1>
            <p className="mt-2 mb-7 text-sm leading-relaxed text-muted">
              {reset
                ? sent
                  ? "Enter the verification code and choose a new password."
                  : "We’ll send a verification code to your GUC email."
                : "Use your GUC email and password."}
            </p>
            {children}
            <p className="mt-7 border-t border-line pt-5 text-xs leading-relaxed text-muted">
              Accounts are provided by the university. Contact the university if you need help with
              access.
            </p>
          </section>
        </div>
        <p className="text-center text-xs leading-relaxed text-muted">
          German University in Cairo · Chronos
        </p>
      </div>
    </main>
  );
}
