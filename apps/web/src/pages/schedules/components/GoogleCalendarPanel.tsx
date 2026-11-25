import { useEffect, useState } from "react";
import { calendarAction, calendarStatus } from "../../../shared/api/calendar";
import { glassButton, glassPanel, spinner } from "../../../shared/ui/styles";

import type { components } from "../../../shared/api/schema";
const authorizationMessages: Record<
  components["schemas"]["GoogleCalendarAuthorizationFailure"],
  string
> = {
  "invalid-state":
    "This Google connection attempt expired or belongs to another sign-in session. Click Connect Google Calendar again in this tab.",
  cancelled: "Google authorization was cancelled. Connect again when ready.",
  "missing-permission":
    "Google Calendar permission was not granted. Connect again and select the permission to create and manage Chronos calendars on Google's consent screen.",
  "offline-access":
    "Google did not provide offline calendar access. Connect again and approve the consent request. If this repeats, remove Chronos access in your Google Account and reconnect.",
  "code-expired":
    "Google's authorization code expired or was already used. Click Connect Google Calendar again; do not refresh the callback page.",
  configuration:
    "Google rejected the application's OAuth settings. Ask your administrator to check the client credentials and exact callback URI.",
  "identity-verification":
    "Chronos could not verify Google's account response. Try connecting again. If it repeats, ask your administrator to check server connectivity and time settings.",
  "provider-unavailable":
    "Chronos could not complete authorization with Google. Try connecting again shortly. If this repeats, ask your administrator to check server connectivity.",
  "in-progress":
    "Another calendar operation is running. Wait for it to finish, then connect again.",
};
function authorizationError() {
  const query = new URLSearchParams(window.location.search);
  if (query.get("google") !== "error") return "";
  const reason = query.get("reason") ?? "";
  return Object.hasOwn(authorizationMessages, reason)
    ? authorizationMessages[reason as keyof typeof authorizationMessages]
    : "Google authorization failed or expired. Try connecting again and allow calendar access.";
}

export function GoogleCalendarPanel({ canSync }: { canSync: boolean }) {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof calendarStatus>> | null>(null);
  const [pending, setPending] = useState<string | null>("status");
  const [error, setError] = useState(authorizationError);
  const [notice, setNotice] = useState(() => {
    const result = new URLSearchParams(window.location.search).get("google");
    return result === "connected"
      ? "Google Calendar connected. Sync your processed schedule when ready."
      : "";
  });
  useEffect(() => {
    let active = true;
    calendarStatus()
      .then((value) => {
        if (active) setStatus(value);
      })
      .catch((failure: unknown) => {
        if (active)
          setError(
            failure instanceof Error ? failure.message : "Could not load connection status.",
          );
      })
      .finally(() => {
        if (active) setPending(null);
      });
    const url = new URL(window.location.href);
    if (url.searchParams.has("google")) {
      url.searchParams.delete("google");
      url.searchParams.delete("reason");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    return () => {
      active = false;
    };
  }, []);
  async function act(action: "connect" | "sync" | "disconnect" | "status") {
    setPending(action);
    setError("");
    setNotice("");
    try {
      if (action !== "status") setNotice(await calendarAction(action));
      setStatus(await calendarStatus());
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Google Calendar is unavailable. Please retry.",
      );
      // A failed sync can invalidate revoked credentials on the server.
      try {
        setStatus(await calendarStatus());
      } catch {
        /* Keep the action error and its retry control. */
      }
    } finally {
      setPending(null);
    }
  }
  const buttonClassName = `${glassButton} ${pending ? "disabled:cursor-wait!" : "disabled:cursor-not-allowed!"}`;
  return (
    <section
      className={`${glassPanel} mb-6 p-5 motion-safe:animate-fade-in sm:p-6`}
      aria-labelledby="google-calendar-title"
      aria-busy={Boolean(pending)}
    >
      <h2 id="google-calendar-title" className="text-lg font-semibold">
        Google Calendar
      </h2>
      <p className="mt-2 text-sm text-muted">
        Sync your processed schedule to a dedicated Chronos calendar. Meetings repeat through the
        teaching period in Africa/Cairo. Sync again after schedule changes.
      </p>
      <p className="mt-2 text-sm">
        {pending === "status" ? (
          "Loading connection…"
        ) : status ? (
          <span className={status.connected ? "text-emerald-800" : "text-red-800"}>
            {status.connected ? "Connected" : "Not connected"}
          </span>
        ) : (
          "Connection status unavailable"
        )}
        {status?.lastSyncedAt &&
          ` · Last synced ${new Date(status.lastSyncedAt).toLocaleString(undefined, { timeZone: "Africa/Cairo" })} (Cairo)`}
      </p>
      {status && !status.configured && (
        <p className="mt-2 text-sm text-muted">
          Google Calendar setup is required. Contact your administrator.
        </p>
      )}
      {status?.connected && (
        <p className="mt-2 text-sm text-muted">
          Disconnect revokes access. Existing calendar events remain in Google.
        </p>
      )}
      {status?.configured && !status.connected && !error && (
        <p className="mt-2 text-sm text-muted">
          On Google's consent screen, select Calendar access before continuing.
        </p>
      )}
      {status?.connected && !canSync && (
        <p className="mt-2 text-sm text-muted">
          Only a validated, processed schedule can be synced. A schedule ready for student review is
          not final.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {!status ? (
          <button
            className={buttonClassName}
            disabled={Boolean(pending)}
            onClick={() => void act("status")}
          >
            Retry connection status
          </button>
        ) : status.connected ? (
          <>
            <button
              className={buttonClassName}
              disabled={Boolean(pending) || !status.configured || !canSync}
              onClick={() => void act("sync")}
            >
              {pending === "sync" && <span aria-hidden="true" className={spinner} />}
              {pending === "sync" ? "Synchronizing…" : "Sync schedule"}
            </button>
            <button
              className={buttonClassName}
              disabled={Boolean(pending) || !status.configured}
              onClick={() => void act("disconnect")}
            >
              {pending === "disconnect" && <span aria-hidden="true" className={spinner} />}
              {pending === "disconnect" ? "Disconnecting…" : "Disconnect Google Calendar"}
            </button>
          </>
        ) : (
          <button
            className={buttonClassName}
            disabled={Boolean(pending) || !status.configured}
            onClick={() => void act("connect")}
          >
            {pending === "connect" && <span aria-hidden="true" className={spinner} />}
            {pending === "connect" ? "Connecting…" : "Connect Google Calendar"}
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="mt-3 text-sm motion-safe:animate-rise">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-800 motion-safe:animate-rise">
          {error}
        </p>
      )}
    </section>
  );
}
