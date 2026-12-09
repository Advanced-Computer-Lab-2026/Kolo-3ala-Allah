// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtraHoursFinanceSummaryPage } from "./ExtraHoursFinanceSummaryPage";

const summaryData = {
  terms: [
    { id: "term-spring", name: "Spring 2026", academicYear: "2025/2026", season: "spring" },
    { id: "term-winter", name: "Winter 2026", academicYear: "2026/2027", season: "winter" },
  ],
  selectedTermId: "term-winter",
  summary: {
    termId: "term-winter",
    billedTotal: 9200,
    collected: { wallet: 1600, gateway: 2400, viaInstallment: 1000 },
    outstandingDeferred: { students: 2, amount: 3000 },
    refunded: { count: 1, amount: 800 },
    chargeCancelled: { count: 1, amount: 400 },
    failedGatewayAttempts: { count: 2, attemptedAmount: 6400 },
    awaitingSettlement: { requests: 1, amount: 3200 },
    aging: [
      { bucket: "overdue", students: 1, amount: 800 },
      { bucket: "within-30-days", students: 1, amount: 1000 },
      { bucket: "days-31-60", students: 1, amount: 1200 },
      { bucket: "beyond-60-days", students: 0, amount: 0 },
    ],
    repeatDeferrers: [
      {
        studentId: "64-10001",
        fullName: "Aya Adel",
        outstandingCharges: 2,
        outstandingAmount: 2000,
      },
    ],
  },
};

const emptyTermsData = { terms: [], selectedTermId: "", summary: null as unknown };

const mocks = vi.hoisted(() => ({
  role: "coordinator" as string,
  requestedTerm: undefined as string | null | undefined,
  phase: "success" as "pending" | "error" | "success",
  refetch: vi.fn(),
}));

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { id: "staff-99", role: mocks.role } }),
}));

vi.mock("../../shared/api/finance", () => ({
  useExtraHoursFinanceSummary: (termId: string | null) => {
    mocks.requestedTerm = termId;
    if (mocks.phase === "pending") {
      return { data: undefined, isPending: true, isError: false, refetch: mocks.refetch };
    }
    if (mocks.phase === "error") {
      return {
        data: undefined,
        isPending: false,
        isError: true,
        error: new Error("Could not load the extra-hours finance summary."),
        refetch: mocks.refetch,
      };
    }
    const data = (globalThis as Record<string, unknown>).__summaryFixture ?? summaryData;
    return { data, isPending: false, isError: false, error: null, refetch: mocks.refetch };
  },
}));

afterEach(() => {
  cleanup();
  delete (globalThis as Record<string, unknown>).__summaryFixture;
  mocks.role = "coordinator";
  mocks.requestedTerm = undefined;
  mocks.phase = "success";
  mocks.refetch.mockReset();
});

function StateCapture() {
  const location = useLocation();
  return <pre data-testid="captured-state">{JSON.stringify(location.state)}</pre>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/extra-hours/finance-summary"]}>
      <Routes>
        <Route path="/" element={<p>Home</p>} />
        <Route path="/extra-hours/finance-summary" element={<ExtraHoursFinanceSummaryPage />} />
        <Route path="/extra-hours/financial-records" element={<StateCapture />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("per-term extra-hours finance summary page", () => {
  it.each(["coordinator", "administrator"])(
    "shows the full term ledger with aging and repeat deferrers to %s",
    (role) => {
      mocks.role = role;
      renderPage();

      expect(screen.getByRole("heading", { name: "Extra-hours finance summary" })).toBeDefined();
      // Default selection is the server-resolved active term.
      expect((screen.getByLabelText("Academic term") as HTMLSelectElement).value).toBe(
        "term-winter",
      );

      const ledger = screen.getByRole("list", { name: "Term money movement" });
      expect(within(ledger).getByText("Total billed")).toBeDefined();
      expect(within(ledger).getByText(/9,200/)).toBeDefined();
      expect(within(ledger).getByText("Collected · Wallet")).toBeDefined();
      expect(within(ledger).getByText(/1,600/)).toBeDefined();
      expect(within(ledger).getByText("Collected · Gateway")).toBeDefined();
      expect(within(ledger).getByText(/2,400/)).toBeDefined();
      expect(within(ledger).getByText("Collected · Via installments")).toBeDefined();
      expect(within(ledger).getByText(/3,000/)).toBeDefined(); // outstanding headline amount
      expect(within(ledger).getByText("Refunded")).toBeDefined();
      expect(
        within(ledger).getByText((content) => /EGP\s*800$/.test(content.trim())),
      ).toBeDefined();
      expect(
        within(ledger).getByText((content) => /EGP\s*400$/.test(content.trim())),
      ).toBeDefined();

      // Informational, non-billed lines.
      expect(screen.getByText(/2 attempts · EGP 6,400 attempted/)).toBeDefined();
      expect(screen.getByText(/1 request · EGP 3,200/)).toBeDefined();

      // Aging headline and fixed bucket rows.
      const aging = screen.getByText(/owe a combined/);
      expect(aging.textContent).toContain("2 students owe a combined EGP 3,000 from Winter 2026");
      expect(screen.getByRole("row", { name: /Overdue/ })).toBeDefined();
      expect(screen.getByRole("row", { name: /Due within 30 days/ })).toBeDefined();
      expect(screen.getByRole("row", { name: "Due in 31–60 days" })).toBeDefined();
      expect(screen.getByRole("row", { name: "Due after 60 days" })).toBeDefined();

      // Repeat deferrer list.
      expect(screen.getByText("Aya Adel")).toBeDefined();
      expect(screen.getByText("64-10001")).toBeDefined();
      expect(screen.getByText("2 charges")).toBeDefined();
    },
  );

  it("requests the selected term when the picker changes", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Academic term"), { target: { value: "term-spring" } });
    expect(mocks.requestedTerm).toBe("term-spring");
  });

  it.each([
    ["Collected · Wallet", { paymentMethod: "wallet", status: "settled" }],
    ["Collected · Gateway", { paymentMethod: "gateway", status: "settled" }],
    ["Collected · Via installments", { settlementOption: "next-installment", status: "settled" }],
    ["Outstanding deferred", { settlementOption: "next-installment", status: "outstanding" }],
    ["Refunded", { settlementOption: "pay-now", status: "cancelled" }],
    ["Cancelled deferred charges", { settlementOption: "next-installment", status: "cancelled" }],
  ] as const)(
    "drills %s down into the financial records page with pre-applied filters",
    (label, expectedFilters) => {
      renderPage();
      const row = screen.getByText(label).closest("li")!;
      fireEvent.click(within(row).getByRole("link", { name: /View records/ }));

      expect(screen.getByTestId("captured-state")).toBeDefined();
      const state = JSON.parse(screen.getByTestId("captured-state").textContent ?? "{}") as Record<
        string,
        unknown
      >;
      expect(state.submitted).toEqual({ filters: expectedFilters });
    },
  );

  it("shows a loading placeholder and an error with retry", () => {
    mocks.phase = "pending";
    renderPage();
    expect(screen.getByRole("status").textContent).toContain("Loading the extra-hours");

    cleanup();
    mocks.phase = "error";
    renderPage();
    expect(screen.getByRole("alert").textContent).toContain(
      "Could not load the extra-hours finance summary.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mocks.refetch).toHaveBeenCalled();
  });

  it("shows an empty state when no academic terms exist", () => {
    (globalThis as Record<string, unknown>).__summaryFixture = emptyTermsData;
    renderPage();
    expect(screen.getByText("No academic terms yet.")).toBeDefined();
    expect(screen.queryByRole("list", { name: "Term money movement" })).toBeNull();
  });

  it.each(["advisor", "normal-student", "advising-student"])(
    "redirects %s away from the summary page",
    (role) => {
      mocks.role = role;
      renderPage();
      expect(screen.getByText("Home")).toBeDefined();
      expect(screen.queryByRole("heading", { name: "Extra-hours finance summary" })).toBeNull();
    },
  );
});
