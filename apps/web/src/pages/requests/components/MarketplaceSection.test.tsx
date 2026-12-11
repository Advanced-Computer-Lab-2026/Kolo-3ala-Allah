// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type {
  MarketplaceMatchView,
  MarketplaceParticipantView,
} from "../../../shared/api/marketplace";
import { MarketplaceSection } from "./MarketplaceSection";

const marketplace = vi.hoisted(() => ({
  matches: [] as MarketplaceMatchView[],
}));

vi.mock("../../../shared/api/marketplace", () => ({
  useMyMarketplaceMatches: () => ({
    data: marketplace.matches,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useConfirmMarketplaceMatch: () => ({ mutateAsync: vi.fn() }),
  useDeclineMarketplaceMatch: () => ({ mutateAsync: vi.fn() }),
  useScanMarketplace: () => ({
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    isError: false,
  }),
}));

function participant(
  label: string,
  overrides: Partial<MarketplaceParticipantView> = {},
): MarketplaceParticipantView {
  return {
    anonymousLabel: label,
    currentGroup: "1",
    destinationGroup: "2",
    confirmationStatus: "Pending",
    confirmedAt: null,
    isViewer: label === "You",
    destinationTemplateId: "template-2",
    scheduleRevision: 1,
    destinationTimetable: null,
    ...overrides,
  };
}

function match(overrides: Partial<MarketplaceMatchView> = {}): MarketplaceMatchView {
  return {
    id: "match-1",
    academicTermId: "term-1",
    academicTermName: "Fall 2026",
    academicYear: "2026-2027",
    season: "Fall",
    matchType: "direct",
    status: "AwaitingConfirmation",
    proposedAt: "2026-10-09T10:00:00Z",
    expiresAt: "2026-10-12T10:00:00Z",
    executedAt: null,
    terminalReason: null,
    confirmedCount: 0,
    participantCount: 2,
    viewerConfirmationStatus: "Pending",
    participants: [participant("You", { isViewer: true }), participant("Other")],
    canConfirm: true,
    canDecline: true,
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  marketplace.matches = [];
});

it("keeps marketplace help collapsed by default and reveals the rules when opened", () => {
  render(<MarketplaceSection />);

  const summary = screen.getByText("How does the marketplace work?");
  const details = summary.closest("details");
  expect(details).toBeTruthy();
  expect(details!.open).toBe(false);

  fireEvent.click(summary);
  expect(details!.open).toBe(true);
  const help = within(details!);
  expect(help.getByText(/direct exchange/i)).toBeTruthy();
  expect(help.getByText(/circular exchange/i)).toBeTruthy();
  expect(help.getByText(/must confirm/i)).toBeTruthy();
  expect(help.getByText(/groups are full/i)).toBeTruthy();
  expect(help.getByText(/24 hours/i)).toBeTruthy();
  expect(help.getByText(/decline or expiry/i)).toBeTruthy();
  expect(help.getByText(/Manual whole-schedule swaps/i)).toBeTruthy();

  fireEvent.click(summary);
  expect(details!.open).toBe(false);
});

it("filters earlier matches by status without hiding active proposals", () => {
  marketplace.matches = [
    match({
      id: "active",
      status: "AwaitingConfirmation",
      expiresAt: "2099-01-01T00:00:00Z",
      participants: [
        participant("You", { isViewer: true, confirmationStatus: "Pending" }),
        participant("Other"),
      ],
    }),
    match({
      id: "executed",
      status: "Executed",
      executedAt: "2026-10-10T12:00:00Z",
      confirmedCount: 2,
      viewerConfirmationStatus: "Confirmed",
      canConfirm: false,
      canDecline: false,
      participants: [
        participant("You", {
          isViewer: true,
          confirmationStatus: "Confirmed",
          confirmedAt: "2026-10-10T11:00:00Z",
        }),
        participant("Other", {
          confirmationStatus: "Confirmed",
          confirmedAt: "2026-10-10T11:30:00Z",
        }),
      ],
    }),
    match({
      id: "declined",
      status: "Declined",
      terminalReason: "A participant declined.",
      viewerConfirmationStatus: "Declined",
      canConfirm: false,
      canDecline: false,
    }),
    match({
      id: "expired",
      status: "Expired",
      expiresAt: "2026-10-09T12:00:00Z",
      canConfirm: false,
      canDecline: false,
    }),
    match({
      id: "invalidated",
      status: "Invalidated",
      terminalReason: "A schedule changed.",
      canConfirm: false,
      canDecline: false,
    }),
  ];

  render(<MarketplaceSection />);

  // Active proposal stays visible outside history.
  expect(screen.getByRole("heading", { name: /Needs your response/i })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Confirm exchange/i })).toBeTruthy();

  const historySummary = screen.getByText(/Earlier matches \(4\)/);
  fireEvent.click(historySummary);
  const history = historySummary.closest("details")!;
  expect(history.open).toBe(true);

  const filter = within(history).getByLabelText("History status");
  expect(filter).toHaveProperty("value", "");

  // Default All preserves history order from the loaded list.
  const allArticles = within(history).getAllByRole("article");
  expect(allArticles.map((article) => article.getAttribute("aria-labelledby"))).toEqual([
    "marketplace-match-executed",
    "marketplace-match-declined",
    "marketplace-match-expired",
    "marketplace-match-invalidated",
  ]);

  fireEvent.change(filter, { target: { value: "Executed" } });
  expect(
    within(history)
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-labelledby")),
  ).toEqual(["marketplace-match-executed"]);
  expect(screen.getByRole("button", { name: /Confirm exchange/i })).toBeTruthy();

  fireEvent.change(filter, { target: { value: "Declined" } });
  expect(
    within(history)
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-labelledby")),
  ).toEqual(["marketplace-match-declined"]);

  fireEvent.change(filter, { target: { value: "Expired" } });
  expect(
    within(history)
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-labelledby")),
  ).toEqual(["marketplace-match-expired"]);

  fireEvent.change(filter, { target: { value: "Invalidated" } });
  expect(
    within(history)
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-labelledby")),
  ).toEqual(["marketplace-match-invalidated"]);

  fireEvent.change(filter, { target: { value: "Executed" } });
  fireEvent.change(filter, { target: { value: "" } });
  expect(within(history).getAllByRole("article")).toHaveLength(4);
});

it("shows an empty history state for a status with no matches", () => {
  marketplace.matches = [
    match({
      id: "declined-only",
      status: "Declined",
      canConfirm: false,
      canDecline: false,
      viewerConfirmationStatus: "Declined",
    }),
  ];

  render(<MarketplaceSection />);
  fireEvent.click(screen.getByText(/Earlier matches \(1\)/));
  const history = screen.getByText(/Earlier matches \(1\)/).closest("details")!;
  const filter = within(history).getByLabelText("History status");

  fireEvent.change(filter, { target: { value: "Executed" } });
  expect(within(history).queryByRole("article")).toBeNull();
  expect(within(history).getByText(/No earlier matches with this status/i)).toBeTruthy();

  fireEvent.change(filter, { target: { value: "" } });
  expect(within(history).getAllByRole("article")).toHaveLength(1);
});
