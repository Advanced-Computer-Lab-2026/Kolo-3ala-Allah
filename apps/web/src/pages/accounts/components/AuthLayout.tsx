import type { ReactNode } from "react";
import { Link } from "react-router";
import { SymbolIcon as Icon } from "./SymbolIcon";
import { tabClasses } from "./auth-styles";

export function AuthLayout({
  reset = false,
  sent = false,
  returnTo,
  children,
}: {
  reset?: boolean;
  sent?: boolean;
  returnTo: string;
  children: ReactNode;
}) {
  const loginUrl = `/login?returnTo=${encodeURIComponent(returnTo)}`;
  const resetUrl = `/reset-password?returnTo=${encodeURIComponent(returnTo)}`;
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
        {children}
        <footer
          className={`flex flex-col items-center gap-1 border-t border-ink/4 pt-6 text-center text-[11px] font-medium text-[#77767b] ${reset ? "mt-9" : "mt-7"}`}
        >
          <p className="m-0">German University in Cairo</p>
        </footer>
      </section>
    </main>
  );
}
