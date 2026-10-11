import { glassPanel, glassButton } from "./styles";

export function QueryState({
  pending,
  error,
  retry,
  variant = "default",
  pendingMessage = "Loading your information…",
  errorMessage = "We couldn’t load this information.",
  retryLabel = "Try again",
}: {
  pending: boolean;
  error: boolean;
  retry: () => unknown;
  variant?: "default" | "compact";
  pendingMessage?: string;
  errorMessage?: string;
  retryLabel?: string;
}) {
  if (pending && variant === "compact")
    return (
      <p role="status" className="text-xs text-muted">
        {pendingMessage}
      </p>
    );
  if (pending)
    return (
      <div className={`${glassPanel} p-9 text-[13px] text-muted`} role="status">
        <span className="mr-3 inline-block size-2 rounded-full bg-accent" />
        {pendingMessage}
      </div>
    );
  if (error && variant === "compact")
    return (
      <div role="alert">
        <p className="mb-3 text-xs text-muted">{errorMessage}</p>
        <button type="button" className={glassButton} onClick={retry}>
          {retryLabel}
        </button>
      </div>
    );
  if (error)
    return (
      <div className={`${glassPanel} p-9 text-[13px] text-muted`} role="alert">
        <p className="mb-4">{errorMessage}</p>
        <button className={glassButton} onClick={retry}>
          {retryLabel}
        </button>
      </div>
    );
  return null;
}
