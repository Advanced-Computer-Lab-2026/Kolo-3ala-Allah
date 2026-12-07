// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type {
  CoordinatorMarketplaceFilters,
  CoordinatorMarketplacePage,
} from "../../../shared/api/marketplace";
import { CoordinatorMarketplaceSection } from "./CoordinatorMarketplaceSection";

const mocks = vi.hoisted(() => ({ hook: vi.fn(), refetch: vi.fn() }));
vi.mock("../../../shared/api/marketplace", () => ({
  useCoordinatorMarketplaceMatches: (filters: unknown, enabled: boolean) =>
    mocks.hook(filters, enabled),
}));

const terms = [
  {
    id: "507f1f77bcf86cd799439011",
    name: "Fall 2026",
    academicYear: "2026-2027",
    season: "Fall",
  },
  {
    id: "507f1f77bcf86cd799439012",
    name: "Spring 2027",
    academicYear: "2026-2027",
    season: "Spring",
  },
];

function item(id: string, termIndex = 0) {
  return {
    id,
    academicTermId: terms[termIndex]!.id,
    academicTermName: terms[termIndex]!.name,
    academicYear: terms[termIndex]!.academicYear,
    season: terms[termIndex]!.season,
    matchType: "direct" as const,
    status: "AwaitingConfirmation" as const,
    proposedAt: "2026-10-09T10:00:00Z",
    expiresAt: "2026-10-12T10:00:00Z",
    executedAt: null,
    terminalReason: null,
    confirmedCount: 1,
    participantCount: 2,
    participants: [
      {
        anonymousLabel: "Participant A",
        currentGroup: "3",
        destinationGroup: "5",
        confirmationStatus: "Confirmed" as const,
        scheduleId: "sch-a",
        scheduleRevision: 1,
      },
      {
        anonymousLabel: "Participant B",
        currentGroup: "5",
        destinationGroup: "3",
        confirmationStatus: "Pending" as const,
        scheduleId: "sch-b",
        scheduleRevision: 2,
      },
    ],
  };
}

function pageOf(overrides: Partial<CoordinatorMarketplacePage> = {}): CoordinatorMarketplacePage {
  return {
    items: [item("m1"), item("m2", 1)],
    page: 1,
    pageSize: 25,
    totalItems: 60,
    totalPages: 3,
    availableTerms: terms,
    ...overrides,
  };
}

function ready(data: CoordinatorMarketplacePage) {
  mocks.hook.mockImplementation(() => ({
    data,
    isPending: false,
    isError: false,
    isPlaceholderData: false,
    refetch: mocks.refetch,
  }));
}

beforeEach(() => ready(pageOf()));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function lastFilters() {
  return mocks.hook.mock.calls.at(-1)?.[0] as CoordinatorMarketplaceFilters;
}

it("shows term labels and the total from the paginated payload", () => {
  render(<CoordinatorMarketplaceSection />);

  expect(screen.getByText("60 matches")).toBeTruthy();
  expect(screen.getByText(/Fall 2026 \(2026-2027\) · Proposed/)).toBeTruthy();
  expect(screen.getByText(/Spring 2027 \(2026-2027\) · Proposed/)).toBeTruthy();
  expect(lastFilters()).toMatchObject({ page: 1, pageSize: 25 });
});

it("builds term options from availableTerms, not just the current page", () => {
  ready(pageOf({ items: [item("m1")] }));
  render(<CoordinatorMarketplaceSection />);

  const select = screen.getByLabelText("Academic term") as HTMLSelectElement;
  const labels = [...select.options].map((option) => option.textContent);
  expect(labels).toEqual(["All terms", "Fall 2026 (2026-2027)", "Spring 2027 (2026-2027)"]);
});

it("filters by term and returns to the first page", () => {
  render(<CoordinatorMarketplaceSection />);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(lastFilters().page).toBe(2);

  fireEvent.change(screen.getByLabelText("Academic term"), {
    target: { value: terms[1]!.id },
  });
  expect(lastFilters()).toMatchObject({
    academicTermId: terms[1]!.id,
    page: 1,
  });
});

it("pages forward and back and disables the ends", () => {
  const { rerender } = render(<CoordinatorMarketplaceSection />);
  const pages = screen.getByRole("navigation", {
    name: "Marketplace match pages",
  });
  expect(within(pages).getByText(/Page 1 of 3 · Showing 1–2 of 60/)).toBeTruthy();
  expect(
    (
      within(pages).getByRole("button", {
        name: "Previous page",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);

  fireEvent.click(within(pages).getByRole("button", { name: "Next page" }));
  expect(lastFilters().page).toBe(2);

  ready(pageOf({ page: 3 }));
  rerender(<CoordinatorMarketplaceSection />);
  const last = screen.getByRole("navigation", {
    name: "Marketplace match pages",
  });
  expect(
    (
      within(last).getByRole("button", {
        name: "Next page",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(
    (
      within(last).getByRole("button", {
        name: "Previous page",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
});

it("hides pagination when everything fits on one page", () => {
  ready(pageOf({ totalItems: 2, totalPages: 1 }));
  render(<CoordinatorMarketplaceSection />);

  expect(screen.queryByRole("navigation", { name: "Marketplace match pages" })).toBeNull();
});

it("shows a loading message while the first page loads", () => {
  mocks.hook.mockImplementation(() => ({
    data: undefined,
    isPending: true,
    isError: false,
    isPlaceholderData: false,
    refetch: mocks.refetch,
  }));
  render(<CoordinatorMarketplaceSection />);

  expect(screen.getByText("Loading marketplace matches…")).toBeTruthy();
});

it("keeps a retry action when loading fails", () => {
  mocks.hook.mockImplementation(() => ({
    data: undefined,
    isPending: false,
    isError: true,
    error: new Error("Service unavailable."),
    isPlaceholderData: false,
    refetch: mocks.refetch,
  }));
  render(<CoordinatorMarketplaceSection />);

  expect(screen.getByText("Service unavailable.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try loading matches again" }));
  expect(mocks.refetch).toHaveBeenCalledTimes(1);
});

it("explains an empty result without pagination", () => {
  ready(pageOf({ items: [], totalItems: 0, totalPages: 0, availableTerms: [] }));
  render(<CoordinatorMarketplaceSection />);

  expect(screen.getByText("No marketplace matches yet")).toBeTruthy();
  expect(screen.getByText("0 matches")).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Marketplace match pages" })).toBeNull();
});

it("offers no actions on a match: oversight is read-only", () => {
  render(<CoordinatorMarketplaceSection />);

  expect(
    screen.queryByRole("button", {
      name: /confirm|decline|check for matches/i,
    }),
  ).toBeNull();
});
