import { useEffect } from "react";
import { useMessages, type Message } from "./messages";
import "./messages.css";

export function MessageCenter() {
  const messages = useMessages((state) => state.messages);
  return (
    <div className="message-center" aria-label="Notifications">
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
    <div className={`message-toast message-toast--${message.kind}`}>
      <span className="message-toast__symbol" aria-hidden="true">
        {message.kind === "error" ? "!" : message.kind === "success" ? "✓" : "i"}
      </span>
      <p role={message.kind === "error" ? "alert" : "status"} aria-atomic="true">
        {message.text}
      </p>
      <button type="button" onClick={() => dismiss(message.id)} aria-label="Dismiss notification">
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
