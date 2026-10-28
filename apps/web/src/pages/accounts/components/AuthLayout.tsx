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
    <main className="grid min-h-svh bg-surface font-chronos text-ink lg:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-[#fafaf7] px-10 py-9 lg:flex xl:px-16">
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-secondary">
            <Icon name="clock" />
          </span>
          <span className="font-editorial text-2xl tracking-tight text-ink">Chronos</span>
        </div>
        <div className="my-auto max-w-sm py-16">
          <div className="mb-6 h-0.5 w-10 bg-accent" aria-hidden="true" />
          <p className="font-editorial text-3xl leading-snug tracking-tight text-ink xl:text-4xl">
            University timetables, advising and academic records.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Sign in with your German University in Cairo account to view your schedule, course
            groups and academic workflow.
          </p>
        </div>
        <p className="text-xs text-muted">
          German University in Cairo<span className="mx-2 text-line">·</span>All schedule times in
          Cairo
        </p>
      </aside>
      <div className="flex min-h-svh min-w-0 flex-col justify-between px-5 py-7 sm:px-10 sm:py-10 lg:px-16 xl:px-24">
        <div className="mx-auto flex w-full max-w-[440px] items-center gap-2.5 lg:hidden">
          <span className="shrink-0 text-secondary">
            <Icon name="clock" />
          </span>
          <span className="font-editorial text-2xl tracking-tight text-ink">Chronos</span>
        </div>
        <div className="my-auto w-full py-10 sm:py-14">
          <section
            className="mx-auto w-full max-w-[440px] xl:max-w-[460px] motion-safe:animate-page-enter"
            aria-labelledby="auth-title"
          >
            <div className="mb-7 border-b border-line pb-6">
              <h1
                className="text-3xl leading-tight font-semibold tracking-tight text-ink sm:text-[34px]"
                id="auth-title"
              >
                {reset ? (sent ? "Check your email" : "Reset your password") : "Sign in"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-[15px]">
                {reset
                  ? sent
                    ? "Enter the verification code and choose a new password."
                    : "We’ll send a verification code to your GUC email."
                  : "Use your GUC email and password."}
              </p>
            </div>
            {children}
            <p className="mt-8 border-t border-line pt-5 text-xs leading-relaxed text-muted">
              Accounts are provided by the university. Contact the university if you need help with
              access.
            </p>
          </section>
        </div>
        <p className="mx-auto w-full max-w-[440px] text-xs text-muted lg:hidden">
          German University in Cairo<span className="mx-2 text-line">·</span>All schedule times in
          Cairo
        </p>
      </div>
    </main>
  );
}
