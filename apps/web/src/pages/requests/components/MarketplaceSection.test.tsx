// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MarketplaceSection } from "./MarketplaceSection";

vi.mock("../../../shared/api/marketplace", () => ({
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

afterEach(cleanup);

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
