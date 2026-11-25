import { useEffect, useRef, useState } from "react";
import { useMessages, type Message } from "./messages";

export function MessageCenter() {
  const messages = useMessages((state) => state.messages);
  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-[1000] grid w-[min(440px,calc(100vw-32px))] gap-2.5 sm:right-6 sm:bottom-6"
      aria-label="Notifications"
    >
      {messages.map((message) => (
        <MessageToast key={message.id} message={message} />
      ))}
    </div>
  );
}

function MessageToast({ message }: { message: Message }) {
  const dismiss = useMessages((state) => state.dismiss);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const toast = useRef<HTMLDivElement>(null);
  const leave = useRef<() => void>(() => undefined);
  leave.current = () => {
    const duration = toast.current
      ? parseFloat(getComputedStyle(toast.current).animationDuration)
      : 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !(duration > 0)) {
      dismiss(message.id);
      return;
    }
    setLeaving(true);
  };
  useEffect(() => {
    if (!leaving) return;
    // Fallback in case animationend never fires.
    const timer = window.setTimeout(() => dismiss(message.id), 200);
    return () => window.clearTimeout(timer);
  }, [leaving, message.id, dismiss]);
  useEffect(() => {
    if (message.kind === "error" || paused) return;
    const timer = window.setTimeout(() => leave.current(), 6000);
    return () => window.clearTimeout(timer);
  }, [message.id, message.kind, paused]);
  return (
    <div
      ref={toast}
      onAnimationEnd={(event) => {
        if (event.animationName === "message-exit") dismiss(message.id);
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex ${leaving ? "animate-message-exit" : "animate-message-enter"} items-center gap-3 rounded-lg border border-line bg-white py-3 pr-2 pl-4 font-chronos text-ink shadow-toast motion-reduce:animate-none`}
    >
      <span
        className={`grid size-[26px] shrink-0 place-items-center rounded-full text-[15px] font-bold motion-safe:animate-badge-pop motion-safe:[animation-delay:120ms] ${message.kind === "error" ? "bg-[#fff0ee] text-[#ba1a1a]" : message.kind === "success" ? "bg-[#edf8f1] text-[#217550]" : "bg-[#eaf2fc] text-secondary"}`}
        aria-hidden="true"
      >
        {message.kind === "error" ? "!" : message.kind === "success" ? "✓" : "i"}
      </span>
      <p
        className="flex-1 text-[13px] leading-5 [overflow-wrap:anywhere]"
        role={message.kind === "error" ? "alert" : "status"}
        aria-atomic="true"
      >
        {message.text}
      </p>
      <button
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-muted transition-[color,background-color,transform] duration-150 hover:bg-wash hover:text-ink active:scale-[0.92]"
        type="button"
        onClick={() => leave.current()}
        aria-label="Dismiss notification"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="m4 4 8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
