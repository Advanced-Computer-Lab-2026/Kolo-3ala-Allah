import { useEffect, useRef, useState } from "react";
import type { MarketplaceMatchView } from "../../../shared/api/marketplace";
import { ConfirmDialog } from "../../../shared/ui/Dialog";
import { formatInstant } from "../../../shared/ui/labels";
import { glassButton, primaryButton, pulseDot, spinner } from "../../../shared/ui/styles";
import { MarketplaceCycleDiagram } from "./MarketplaceCycleDiagram";
import { MarketplaceTimetablePreview } from "./MarketplaceTimetablePreview";
import {
  defaultTerminalReason,
  effectiveStatus,
  matchStatusBadge,
  matchStatusLabel,
  matchTypeLabel,
  termLabelFor,
} from "./marketplace-display";

type Action = "confirm" | "decline";

/**
 * One proposed exchange for the signed-in student. The student sees the shape of the
 * exchange and each participant's progress, never the other students' identities.
 * `onConfirm` and `onDecline` must reject with an Error when the server refuses.
 */
export function MarketplaceMatchCard({
  match,
  onConfirm,
  onDecline,
  now = Date.now(),
}: {
  match: MarketplaceMatchView;
  onConfirm: () => Promise<unknown>;
  onDecline: () => Promise<unknown>;
  /** Current time in milliseconds; injectable so expiry is testable. */
  now?: number;
}) {
  const [dialog, setDialog] = useState<Action | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const articleRef = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);

  const status = effectiveStatus(match, now);
  const open = status === "AwaitingConfirmation";
  const viewer = match.participants.find((participant) => participant.isViewer);
  const viewerStatus = match.viewerConfirmationStatus;
  const canAct = open && (match.canConfirm || match.canDecline);
  const confirmedPercent = Math.min(
    100,
    Math.round((match.confirmedCount / Math.max(1, match.participantCount)) * 100),
  );
  const remaining = match.participantCount - match.confirmedCount;
  const title = matchTypeLabel(match.matchType, match.participantCount);
  const headingId = `marketplace-match-${match.id}`;
  const move = viewer ? `Group ${viewer.currentGroup} → Group ${viewer.destinationGroup}` : "";
  const termLabel = termLabelFor(match);

  // The action buttons disappear once the match settles, so hand focus to the card.
  useEffect(() => {
    if (dialog !== null || !restoreFocus.current) return;
    restoreFocus.current = false;
    const article = articleRef.current;
    if (article && !article.contains(document.activeElement)) article.focus();
  }, [dialog]);

  async function run(action: Action) {
    setPending(true);
    setError("");
    try {
      await (action === "confirm" ? onConfirm() : onDecline());
      restoreFocus.current = true;
      setDialog(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    } finally {
      setPending(false);
    }
  }

  function closeDialog() {
    setDialog(null);
  }

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="py-5 outline-none first:pt-0 last:pb-0 focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 id={headingId} className="text-sm font-semibold text-ink">
            {title}
          </h3>
          {(termLabel || move) && (
            <p className="mt-0.5 text-xs text-muted">
              {termLabel}
              {termLabel && move ? " · " : ""}
              {move && (
                <>
                  Your move: <span className="font-semibold text-ink">{move}</span>
                </>
              )}
            </p>
          )}
        </div>
        <span className={matchStatusBadge[status]}>
          {open && <span className={pulseDot} />}
          {matchStatusLabel[status]}
        </span>
      </div>

      <div className="mt-4">
        <MarketplaceCycleDiagram matchType={match.matchType} participants={match.participants} />
      </div>

      {open && viewer && (
        <MarketplaceTimetablePreview
          viewer={viewer}
          defaultOpen={match.canConfirm}
          headingId={headingId}
        />
      )}

      <div className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
          <span id={`${headingId}-progress`} className="font-semibold text-ink">
            {match.confirmedCount} of {match.participantCount} confirmed
          </span>
          {open && (
            <span className="text-muted">
              Expires {formatInstant(match.expiresAt)} (Cairo time)
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-labelledby={`${headingId}-progress`}
          aria-valuemin={0}
          aria-valuemax={match.participantCount}
          aria-valuenow={match.confirmedCount}
          aria-valuetext={`${match.confirmedCount} of ${match.participantCount} students confirmed`}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface ring-1 ring-line ring-inset"
        >
          <div
            className="h-full origin-left rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out"
            style={{ width: `${confirmedPercent}%` }}
          />
        </div>
      </div>

      <div className="mt-3 text-sm" role="status">
        {open && viewerStatus === "Confirmed" && (
          <p className="text-muted">
            You confirmed. Waiting for {remaining} more {remaining === 1 ? "student" : "students"}{" "}
            before your schedule changes.
          </p>
        )}
        {open && viewerStatus !== "Confirmed" && (
          <p className="text-muted">
            Your schedule changes only when all {match.participantCount} students confirm. If you
            decline, nobody’s schedule changes.
          </p>
        )}
        {status === "Executed" && (
          <p className="font-medium text-emerald-800">
            Exchange complete
            {match.executedAt ? ` on ${formatInstant(match.executedAt)}` : ""}.
            {viewer ? ` Your schedule now follows Group ${viewer.destinationGroup}.` : ""}
          </p>
        )}
        {(status === "Declined" || status === "Expired" || status === "Invalidated") && (
          <p className="text-muted">
            {(status === match.status ? match.terminalReason : null) ??
              defaultTerminalReason[status]}
          </p>
        )}
      </div>

      {canAct && (
        <div className="mt-4 flex flex-wrap gap-3">
          {match.canConfirm && (
            <button
              type="button"
              className={primaryButton}
              disabled={pending}
              aria-label={`Confirm exchange to Group ${viewer?.destinationGroup ?? ""}`.trim()}
              onClick={() => {
                setError("");
                setDialog("confirm");
              }}
            >
              Confirm exchange
            </button>
          )}
          {match.canDecline && (
            <button
              type="button"
              className={`${glassButton} text-red-800`}
              disabled={pending}
              onClick={() => {
                setError("");
                setDialog("decline");
              }}
            >
              Decline
            </button>
          )}
        </div>
      )}

      {pending && dialog === null && (
        <p role="status" className="mt-3 inline-flex items-center gap-2 text-xs text-muted">
          <span aria-hidden="true" className={spinner} />
          Updating…
        </p>
      )}
      {error && dialog === null && (
        <p role="alert" className="mt-3 text-sm text-red-800 motion-safe:animate-fade-in">
          {error}
        </p>
      )}

      {dialog && (
        <ConfirmDialog
          title={dialog === "confirm" ? "Confirm this exchange?" : "Decline this exchange?"}
          confirmLabel={dialog === "confirm" ? "Confirm exchange" : "Decline exchange"}
          danger={dialog === "decline"}
          pending={pending}
          onCancel={closeDialog}
          onConfirm={() => void run(dialog)}
          description={
            <>
              {dialog === "confirm" ? (
                <p>
                  {move ? `You will move ${move}. ` : ""}
                  If all {match.participantCount} students confirm, the schedules change right away
                  and the exchange cannot be undone.
                </p>
              ) : (
                <p>
                  The exchange is cancelled for all {match.participantCount} students and no
                  schedule changes.
                </p>
              )}
              {error && (
                <p role="alert" className="mt-3 text-red-800">
                  {error}
                </p>
              )}
            </>
          }
        />
      )}
    </article>
  );
}
