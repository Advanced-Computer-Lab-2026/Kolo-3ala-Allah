import type {
  MarketplaceConfirmationStatus,
  MarketplaceMatchStatus,
  MarketplaceMatchType,
} from "../../../shared/api/marketplace";
import { badge } from "../../../shared/ui/styles";

export const matchStatusLabel: Record<MarketplaceMatchStatus, string> = {
  AwaitingConfirmation: "Awaiting confirmation",
  Executed: "Exchange complete",
  Declined: "Declined",
  Expired: "Expired",
  Invalidated: "No longer valid",
};

export const matchStatusBadge: Record<MarketplaceMatchStatus, string> = {
  AwaitingConfirmation: badge.warning,
  Executed: badge.success,
  Declined: badge.neutral,
  Expired: badge.danger,
  Invalidated: badge.danger,
};

export const confirmationLabel: Record<MarketplaceConfirmationStatus, string> = {
  Pending: "Waiting",
  Confirmed: "Confirmed",
  Declined: "Declined",
};

export function matchTypeLabel(type: MarketplaceMatchType, participantCount: number) {
  return type === "direct" ? "Direct exchange" : `${participantCount}-student circular exchange`;
}

export const defaultTerminalReason: Partial<Record<MarketplaceMatchStatus, string>> = {
  Declined: "A participant declined, so no schedule changed.",
  Expired: "Not everyone confirmed before the deadline, so no schedule changed.",
  Invalidated:
    "A schedule or request changed after this match was proposed, so no schedule changed.",
};

/**
 * The server expires matches lazily, so an unconfirmed match past its deadline is shown
 * as expired even before the status catches up.
 */
export function effectiveStatus(
  match: { status: MarketplaceMatchStatus; expiresAt: string },
  now: number,
): MarketplaceMatchStatus {
  return match.status === "AwaitingConfirmation" && Date.parse(match.expiresAt) <= now
    ? "Expired"
    : match.status;
}

/** Term label from whichever fields the server provided, e.g. "Fall 2026 (Fall 2026-2027)". */
export function termLabelFor(term: {
  academicTermName?: string | null | undefined;
  academicYear?: string | null | undefined;
  season?: string | null | undefined;
}): string | null {
  const name = term.academicTermName?.trim() || null;
  const extras = [term.season, term.academicYear]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part) && !name?.includes(part!));
  if (name) return extras.length > 0 ? `${name} (${extras.join(" ")})` : name;
  return extras.length > 0 ? extras.join(" ") : null;
}
