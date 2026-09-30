import { glassPanel, glassButton } from "./styles";

export function QueryState({
  pending,
  error,
  retry,
}: {
  pending: boolean;
  error: boolean;
  retry: () => unknown;
}) {
  if (pending)
    return (
      <div className={`${glassPanel} p-9 text-[13px] text-[#62666f]`} role="status">
        <span className="mr-3 inline-block size-2 rounded-full bg-accent" />
        Loading your information…
      </div>
    );
  if (error)
    return (
      <div className={`${glassPanel} p-9 text-[13px] text-[#62666f]`} role="alert">
        <p className="mb-4">We couldn’t load this information.</p>
        <button className={glassButton} onClick={retry}>
          Try again
        </button>
      </div>
    );
  return null;
}
