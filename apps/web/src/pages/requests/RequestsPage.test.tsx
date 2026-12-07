// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { RequestsPage } from "./RequestsPage";

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), reset: vi.fn() }));
const group = {
  groupNumber: "2",
  major: "CS",
  semester: 5,
  sessions: [],
  courseCodes: [],
};
vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: "normal-student" } }),
}));
vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => ({ data: [] }),
}));
vi.mock("../../shared/api/marketplace", () => ({
  useMyMarketplaceMatches: () => ({
    data: [],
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
vi.mock("../../shared/api/requests", () => ({
  useEligibleSwapRequests: () => ({ data: [] }),
  useMySwapRequests: () => ({
    data: [
      {
        id: "request-1",
        status: "Open",
        submittedAt: "2026-10-01T10:00:00Z",
        currentGroup: group,
        desiredGroups: [group],
      },
    ],
  }),
  useSwapDestinations: () => ({ data: undefined }),
  useSubmitSwapRequest: () => ({ reset: vi.fn() }),
  useWithdrawSwapRequest: () => ({
    mutate: mocks.mutate,
    reset: mocks.reset,
    isPending: false,
    isError: false,
  }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("requires confirmation before withdrawing the named request", () => {
  render(
    <MemoryRouter>
      <RequestsPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /withdraw swap request submitted/i }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByText(/group 2.*cannot be reopened/i)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(mocks.mutate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /withdraw swap request submitted/i }));
  fireEvent.click(screen.getByRole("button", { name: "Withdraw request" }));
  expect(mocks.mutate).toHaveBeenCalledTimes(1);
  expect(mocks.mutate.mock.calls[0]?.[0]).toBe("request-1");
});

it("offers marketplace matching to normal students only for their own term", () => {
  render(
    <MemoryRouter>
      <RequestsPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Check for matches" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: /marketplace match pages/i })).toBeNull();
});
