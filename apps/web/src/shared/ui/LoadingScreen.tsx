/**
 * Chronos loading states. The brand's clock mark keeps time while work is pending:
 * the minute hand sweeps and settles, the hour hand creeps, and the accent rule
 * inches along beneath. Everything fades in after a short delay so fast loads
 * never flash a loader. With reduced motion the hands rest and the text carries
 * the state.
 */
function ClockMark({ size }: { size: "lg" | "md" }) {
  return (
    <span
      className={`relative grid place-items-center rounded-full bg-white text-secondary shadow-sm ring-1 ring-line ${size === "lg" ? "size-20" : "size-14"}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full ring-1 ring-accent/30 motion-safe:animate-soft-ping"
      />
      <svg
        viewBox="0 0 24 24"
        className={size === "lg" ? "size-11" : "size-8"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        {[0, 90, 180, 270].map((angle) => (
          <path
            key={angle}
            d="M12 3.4v1.2"
            className="opacity-40"
            transform={`rotate(${angle} 12 12)`}
          />
        ))}
        <path
          d="M12 12V7.6"
          className="[transform-origin:12px_12px] motion-safe:animate-hour-hand"
        />
        <path
          d="M12 12V5.2"
          className="text-accent [transform-origin:12px_12px] motion-safe:animate-minute-hand"
        />
        <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

function ProgressRule() {
  return (
    <span aria-hidden="true" className="block h-[3px] w-28 overflow-hidden rounded-full bg-line/70">
      <span className="block h-full rounded-full bg-accent [clip-path:inset(0_68%_0_0_round_9999px)] motion-safe:animate-inchworm" />
    </span>
  );
}

/** Full-screen state before the workspace exists, such as checking the session. */
export function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="grid min-h-svh place-items-center bg-surface px-6 py-10 font-chronos text-ink">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-5 text-center motion-safe:animate-fade-in motion-safe:[animation-delay:180ms]"
      >
        <ClockMark size="lg" />
        <div>
          <p className="font-editorial text-3xl tracking-tight">Chronos</p>
          <p className="mt-1 text-sm text-muted">{message}</p>
        </div>
        <ProgressRule />
      </div>
    </main>
  );
}

/** In-shell state while a page's code loads; the sidebar and top bar stay in place. */
export function PageLoading({ message = "Loading page…" }: { message?: string }) {
  return (
    <div className="grid min-h-[60svh] place-items-center">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-4 text-center motion-safe:animate-fade-in motion-safe:[animation-delay:180ms]"
      >
        <ClockMark size="md" />
        <p className="text-sm font-medium text-muted">{message}</p>
        <ProgressRule />
      </div>
    </div>
  );
}
