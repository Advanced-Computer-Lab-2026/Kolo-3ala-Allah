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
      <div className="glass state-panel" role="status">
        <span className="loading-dot" />
        Loading your information…
      </div>
    );
  if (error)
    return (
      <div className="glass state-panel" role="alert">
        <p>We couldn’t load this information.</p>
        <button className="glass-button" onClick={retry}>
          Try again
        </button>
      </div>
    );
  return null;
}
