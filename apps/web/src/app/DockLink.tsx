import type { ReactNode } from "react";
import { NavLink } from "react-router";

export function DockLink({
  to,
  end = false,
  children,
}: {
  to: string;
  end?: boolean;
  children: ReactNode;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className="flex min-w-[84px] shrink-0 flex-col items-center gap-[5px] rounded-2xl px-3.5 py-2.5 text-[10px] font-semibold text-muted hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink aria-[current=page]:bg-white/93 aria-[current=page]:text-ink aria-[current=page]:shadow-[0_3px_10px_#090a0f0a] max-[650px]:min-w-[82px] max-[650px]:px-2.5 max-[650px]:py-[9px]"
    >
      {children}
    </NavLink>
  );
}
