import type {
  MarketplaceConfirmationStatus,
  MarketplaceMatchType,
} from "../../../shared/api/marketplace";
import { Icon } from "../../../shared/ui/Icon";
import { confirmationLabel } from "./marketplace-display";

export type DiagramParticipant = {
  anonymousLabel: string;
  currentGroup: string;
  destinationGroup: string;
  confirmationStatus: MarketplaceConfirmationStatus;
  isViewer?: boolean;
};

const statusText: Record<MarketplaceConfirmationStatus, string> = {
  Pending: "text-amber-800",
  Confirmed: "text-emerald-800",
  Declined: "text-red-800",
};

/**
 * Shows who moves where in an exchange without revealing identities. Participants are
 * drawn in order with an arrow between neighbours: a direct exchange is a two-way swap
 * (A ⇄ B) and a circular exchange loops back to the first participant (A → B → C → A).
 * The ordered list is the accessible description; the arrows are decoration.
 */
export function MarketplaceCycleDiagram({
  matchType,
  participants,
}: {
  matchType: MarketplaceMatchType;
  participants: DiagramParticipant[];
}) {
  const first = participants[0];
  const circular = matchType === "circular";
  const summary = circular
    ? `Circular exchange between ${participants.length} students; each takes the next student's group and the last returns to the first.`
    : "Direct exchange between 2 students who trade groups.";

  return (
    <figure aria-label={summary} className="m-0">
      <ol className="flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {participants.map((participant, index) => {
          const last = index === participants.length - 1;
          return (
            <li
              key={participant.anonymousLabel}
              className="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center"
            >
              <div
                className={`min-w-0 rounded-lg border px-3 py-2.5 sm:min-w-36 ${
                  participant.isViewer ? "border-accent bg-wash" : "border-line bg-surface/60"
                }`}
              >
                <p className="text-xs font-semibold break-words text-ink">
                  {participant.anonymousLabel}
                  {participant.isViewer && " (you)"}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-ink">
                  Group {participant.currentGroup}
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only"> moves to </span>
                  Group {participant.destinationGroup}
                </p>
                <p
                  className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${statusText[participant.confirmationStatus]}`}
                >
                  {participant.confirmationStatus === "Confirmed" && (
                    <Icon name="check" className="size-3.5" />
                  )}
                  {confirmationLabel[participant.confirmationStatus]}
                </p>
              </div>
              {(!last || circular) && (
                <span
                  aria-hidden="true"
                  className="grid shrink-0 place-items-center self-center text-secondary"
                >
                  <Icon
                    name={circular ? "arrow" : "swap"}
                    className="size-5 rotate-90 sm:rotate-0"
                  />
                </span>
              )}
              {last && circular && first && (
                <span className="text-xs text-muted">
                  <span className="sr-only">Then returns to </span>
                  <span aria-hidden="true">Back to </span>
                  {first.anonymousLabel}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
