import { useEffect } from "react";
import { useMessages, type Message } from "./messages";

export function MessageCenter() {
  const messages = useMessages((state) => state.messages);
  return (
    <div
      className="pointer-events-none fixed top-[max(24px,env(safe-area-inset-top))] left-1/2 z-[1000] grid w-[min(440px,calc(100vw-32px))] -translate-x-1/2 gap-2.5"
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
  useEffect(() => {
    const timer = window.setTimeout(
      () => dismiss(message.id),
      message.kind === "error" ? 10000 : 6000,
    );
    return () => window.clearTimeout(timer);
  }, [message.id, message.kind, dismiss]);
  return (
    <div className="pointer-events-auto flex animate-message-enter items-center gap-3 rounded-2xl border border-white/92 bg-white/93 py-3.5 pr-3.5 pl-4 font-chronos text-ink shadow-toast backdrop-blur-[24px] motion-reduce:animate-none">
      <span
        className={`grid size-[26px] shrink-0 place-items-center rounded-full text-[15px] font-bold ${message.kind === "error" ? "bg-[#fff0ee] text-[#ba1a1a]" : message.kind === "success" ? "bg-[#edf8f1] text-[#217550]" : "bg-[#eaf2fc] text-secondary"}`}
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
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-[#77767b] hover:bg-[#eceef2] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        type="button"
        onClick={() => dismiss(message.id)}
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
