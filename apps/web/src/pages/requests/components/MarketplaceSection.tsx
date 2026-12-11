import { useEffect, useMemo, useRef, useState } from "react";
import {
  useConfirmMarketplaceMatch,
  useDeclineMarketplaceMatch,
  useMyMarketplaceMatches,
  useScanMarketplace,
  type MarketplaceMatchView,
} from "../../../shared/api/marketplace";
import { Icon } from "../../../shared/ui/Icon";
import { QueryState } from "../../../shared/ui/QueryState";
import {
  detailLabel,
  fieldInput,
  glassButton,
  glassPanel,
  iconTurn,
  spinner,
} from "../../../shared/ui/styles";
import { MarketplaceMatchCard } from "./MarketplaceMatchCard";
import { effectiveStatus } from "./marketplace-display";

/** Terminal history statuses only; awaiting confirmation stays in the live sections. */
const HISTORY_STATUS_FILTERS = ["Executed", "Declined", "Expired", "Invalidated"] as const;
type HistoryStatusFilter = "" | (typeof HISTORY_STATUS_FILTERS)[number];

/** Re-renders on an interval so a match flips to expired without a reload. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function MatchGroup({
  id,
  title,
  description,
  matches,
  now,
  onConfirm,
  onDecline,
}: {
  id: string;
  title: string;
  description?: string;
  matches: MarketplaceMatchView[];
  now: number;
  onConfirm: (match: MarketplaceMatchView) => Promise<unknown>;
  onDecline: (match: MarketplaceMatchView) => Promise<unknown>;
}) {
  if (matches.length === 0) return null;
  return (
    <section aria-labelledby={id} className="space-y-1">
      <h3 id={id} className="text-sm font-bold text-ink">
        {title} <span className="font-semibold text-muted">({matches.length})</span>
      </h3>
      {description && <p className="text-xs text-muted">{description}</p>}
      <div className="divide-y divide-line/70 pt-3">
        {matches.map((match) => (
          <MarketplaceMatchCard
            key={match.id}
            match={match}
            now={now}
            onConfirm={() => onConfirm(match)}
            onDecline={() => onDecline(match)}
          />
        ))}
      </div>
    </section>
  );
}

export function MarketplaceSection() {
  const matchesQuery = useMyMarketplaceMatches();
  const confirmMatch = useConfirmMarketplaceMatch();
  const declineMatch = useDeclineMarketplaceMatch();
  const scan = useScanMarketplace();
  const [notice, setNotice] = useState("");
  const [focusNotice, setFocusNotice] = useState(false);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>("");
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const now = useNow();

  // A confirmed or declined match moves between groups (or loses its buttons), so the
  // control that opened the dialog may be gone. Move focus to the result message.
  useEffect(() => {
    if (!focusNotice || !notice) return;
    noticeRef.current?.focus();
    setFocusNotice(false);
  }, [focusNotice, notice]);

  const groups = useMemo(() => {
    const matches = matchesQuery.data ?? [];
    const needsResponse: MarketplaceMatchView[] = [];
    const waiting: MarketplaceMatchView[] = [];
    const earlier: MarketplaceMatchView[] = [];
    for (const match of matches) {
      if (effectiveStatus(match, now) !== "AwaitingConfirmation") earlier.push(match);
      else if (match.viewerConfirmationStatus === "Confirmed") waiting.push(match);
      else needsResponse.push(match);
    }
    return { needsResponse, waiting, earlier };
  }, [matchesQuery.data, now]);

  // Client-side only: narrow already-loaded history without touching live proposals.
  const filteredEarlier = useMemo(() => {
    if (!historyStatus) return groups.earlier;
    return groups.earlier.filter((match) => effectiveStatus(match, now) === historyStatus);
  }, [groups.earlier, historyStatus, now]);

  async function confirm(match: MarketplaceMatchView) {
    setNotice("");
    const result = await confirmMatch.mutateAsync(match.id);
    const viewer = result.participants.find((participant) => participant.isViewer);
    setNotice(
      result.status === "Executed"
        ? `Exchange complete.${viewer ? ` Your schedule is now Group ${viewer.destinationGroup}.` : ""}`
        : "Confirmation recorded. Your schedule changes once every student confirms.",
    );
    setFocusNotice(true);
  }

  async function decline(match: MarketplaceMatchView) {
    setNotice("");
    await declineMatch.mutateAsync(match.id);
    setNotice("Exchange declined. No schedule changed.");
    setFocusNotice(true);
  }

  function checkForMatches() {
    setNotice("");
    scan.reset();
    scan.mutate(undefined, {
      onSuccess: (result) =>
        setNotice(
          result.createdMatchIds.length === 0
            ? "No new matches right now. Chronos checks again when preferences change."
            : `Found ${result.createdMatchIds.length} new ${result.createdMatchIds.length === 1 ? "match" : "matches"}.`,
        ),
    });
  }

  const total = matchesQuery.data?.length ?? 0;

  return (
    <section
      id="marketplace"
      aria-labelledby="marketplace-heading"
      className={`${glassPanel} scroll-mt-6 space-y-5 p-5 sm:p-6`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="marketplace-heading" className="text-base font-bold text-ink">
            Smart Schedule Swap Marketplace
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted">
            Chronos proposes direct and circular exchanges from open swap requests. Other students
            appear only as anonymous participants, and nothing changes until every participant
            confirms.
          </p>
        </div>
        <button
          type="button"
          className={glassButton}
          disabled={scan.isPending}
          onClick={checkForMatches}
        >
          {scan.isPending ? (
            <>
              <span aria-hidden="true" className={spinner} />
              Checking…
            </>
          ) : (
            "Check for matches"
          )}
        </button>
      </div>

      <details className="group rounded-lg border border-line bg-surface/50">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
          How does the marketplace work?
          <Icon name="chevronRight" className={`size-3.5 shrink-0 ${iconTurn}`} />
        </summary>
        <div className="space-y-2 border-t border-line px-3 py-3 text-xs text-muted motion-safe:animate-fade-in">
          <ul className="list-disc space-y-1.5 pl-4 marker:text-secondary/70">
            <li>
              Chronos can propose a <span className="font-semibold text-ink">direct exchange</span>{" "}
              between two students who want each other’s groups.
            </li>
            <li>
              It can also propose a{" "}
              <span className="font-semibold text-ink">circular exchange</span> among three students
              (A → B → C → A).
            </li>
            <li>
              Everyone in the proposal must confirm before any schedule changes. Decline cancels the
              proposal for all participants.
            </li>
            <li>
              Exchanges can still run when destination groups are full, because seats move together
              in one step.
            </li>
            <li>
              Proposals expire after 24 hours, or sooner if the term’s whole-schedule swap deadline
              arrives first.
            </li>
            <li>
              After a decline or expiry, Chronos may propose another match if your open request is
              still eligible.
            </li>
            <li>
              Manual whole-schedule swaps below stay available alongside marketplace proposals.
            </li>
          </ul>
        </div>
      </details>

      {scan.isError && (
        <p role="alert" className="text-sm text-red-800 motion-safe:animate-fade-in">
          {scan.error.message}
        </p>
      )}
      {notice && (
        <p
          ref={noticeRef}
          role="status"
          tabIndex={-1}
          className="text-sm font-medium text-accent outline-none motion-safe:animate-fade-in"
        >
          {notice}
        </p>
      )}

      <QueryState
        pending={matchesQuery.isPending}
        error={matchesQuery.isError}
        retry={() => matchesQuery.refetch()}
        variant="compact"
        pendingMessage="Loading your marketplace matches…"
        errorMessage={matchesQuery.error?.message ?? "We couldn’t load your marketplace matches."}
        retryLabel="Try loading matches again"
      />

      {matchesQuery.data && total === 0 && (
        <div className="py-2 text-sm">
          <h3 className="text-sm font-semibold text-ink">No marketplace matches yet</h3>
          <p className="mt-1 max-w-xl text-xs text-muted">
            Submit a whole-schedule swap request below. When other students’ requests line up with
            yours, the proposed exchange appears here for you to confirm or decline.
          </p>
        </div>
      )}

      {matchesQuery.data && total > 0 && (
        <div className="space-y-6">
          <MatchGroup
            id="marketplace-needs-response"
            title="Needs your response"
            matches={groups.needsResponse}
            now={now}
            onConfirm={confirm}
            onDecline={decline}
          />
          <MatchGroup
            id="marketplace-waiting"
            title="Waiting for others"
            description="You have confirmed. These exchanges run as soon as the remaining students confirm."
            matches={groups.waiting}
            now={now}
            onConfirm={confirm}
            onDecline={decline}
          />
          {groups.earlier.length > 0 && (
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
                Earlier matches ({groups.earlier.length})
                <Icon name="chevronRight" className={`size-3.5 ${iconTurn}`} />
              </summary>
              <div className="space-y-3 pt-3 motion-safe:animate-fade-in">
                <div className="max-w-xs min-w-0">
                  <label htmlFor="marketplace-history-status" className={detailLabel}>
                    History status
                  </label>
                  <select
                    id="marketplace-history-status"
                    className={fieldInput}
                    value={historyStatus}
                    onChange={(event) =>
                      setHistoryStatus(event.target.value as HistoryStatusFilter)
                    }
                  >
                    <option value="">All</option>
                    {HISTORY_STATUS_FILTERS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredEarlier.length === 0 ? (
                  <p role="status" className="py-2 text-sm text-muted">
                    No earlier matches with this status.
                  </p>
                ) : (
                  <div className="divide-y divide-line/70">
                    {filteredEarlier.map((match) => (
                      <MarketplaceMatchCard
                        key={match.id}
                        match={match}
                        now={now}
                        onConfirm={() => confirm(match)}
                        onDecline={() => decline(match)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
