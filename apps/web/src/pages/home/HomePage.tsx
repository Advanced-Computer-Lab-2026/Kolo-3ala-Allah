import { useState } from "react";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";

export function HomePage() {
  const [count, setCount] = useState(0);
  const [isSending, setIsSending] = useState(false);

  async function pingApi() {
    if (isSending) return;

    setIsSending(true);

    try {
      const { data, error: apiError } = await apiClient.GET("/api/health");

      if (apiError || data?.status !== "ok") {
        throw new Error("The API did not respond successfully.");
      }

      setCount((current) => current + 1);
    } catch {
      notify.error("Could not reach the API. Make sure the backend is running.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main className="dreamscape">
      <div className="dreamscape__glow dreamscape__glow--left" aria-hidden="true" />
      <div className="dreamscape__glow dreamscape__glow--right" aria-hidden="true" />

      <section className="welcome" aria-labelledby="project-name">
        <div className="welcome__stars" aria-hidden="true">
          <span>✦</span>
          <span>✧</span>
          <span>✦</span>
        </div>

        <p className="welcome__eyebrow">A little space for every moment</p>
        <h1 id="project-name">Chronos</h1>
        <p className="welcome__subtitle">Your schedule, with room to breathe.</p>

        <div className="welcome__action">
          <button type="button" onClick={pingApi} disabled={isSending}>
            <span aria-hidden="true">✧</span>
            {isSending ? "Sending…" : "Ping the API"}
            <span aria-hidden="true">↗</span>
          </button>
          <p className="welcome__count" aria-live="polite">
            Successful pings <strong>{count}</strong>
          </p>
        </div>
      </section>

      <p className="dreamscape__footer">Made for the moments ahead</p>
    </main>
  );
}
