// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WalletPage } from "./WalletPage";

const mocks = vi.hoisted(() => ({
  role: "advising-student",
  mutate: vi.fn(),
  payMutate: vi.fn(),
  walletBalance: 1500,
  payPending: false,
  payErrorMessage: null as string | null,
  payResult: null as null | {
    requestId: string;
    amount: number;
    resultingBalance: number;
    activatedCourses: string[];
  },
  isPending: false,
  isError: false,
  errorMessage: null as string | null,
  result: null as null | {
    requestId: string;
    amount: number;
    installmentDueAt: string;
    activatedCourses: string[];
  },
  nextInstallment: { id: "installment-next", dueAt: "2026-12-15T00:00:00.000Z" } as null | {
    id: string;
    dueAt: string;
  },
}));

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: mocks.role } }),
}));

vi.mock("../../shared/api/finance", () => ({
  useWallet: () => ({
    data: { balance: mocks.walletBalance, currency: "EGP", transactions: [] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useApprovedExtraHours: () => ({
    data: [
      {
        id: "approved-request-92",
        academicTermId: "winter-2026",
        approvedAt: "2026-10-30T10:00:00.000Z",
        totalCost: 1000,
        nextInstallment: mocks.nextInstallment,
        courses: [
          {
            courseCode: "CSEN 501",
            courseName: "Data Base I",
            creditHours: 6,
            pricePerHour: 100,
            subtotal: 600,
          },
          {
            courseCode: "MATH 501",
            courseName: "Mathematics V (Discrete Math)",
            creditHours: 4,
            pricePerHour: 100,
            subtotal: 400,
          },
        ],
      },
    ],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useConfirmDeferredExtraHours: () => ({
    mutate: mocks.mutate,
    variables: mocks.isPending ? "approved-request-92" : undefined,
    isPending: mocks.isPending,
    isError: mocks.isError,
    error: mocks.errorMessage ? new Error(mocks.errorMessage) : null,
    data: mocks.result,
  }),
  useConfirmPaidExtraHours: () => ({
    mutate: mocks.payMutate,
    variables: mocks.payPending || mocks.payErrorMessage ? "approved-request-92" : undefined,
    isPending: mocks.payPending,
    isError: Boolean(mocks.payErrorMessage),
    error: mocks.payErrorMessage ? new Error(mocks.payErrorMessage) : null,
    data: mocks.payResult,
  }),
}));

function renderWallet() {
  return render(
    <MemoryRouter initialEntries={["/wallet"]}>
      <WalletPage />
    </MemoryRouter>,
  );
}

describe("REQ-90 wallet payment choice", () => {
  beforeEach(() => {
    mocks.role = "advising-student";
    mocks.mutate.mockClear();
    mocks.payMutate.mockClear();
    mocks.walletBalance = 1500;
    mocks.payPending = false;
    mocks.payErrorMessage = null;
    mocks.payResult = null;
    mocks.isPending = false;
    mocks.isError = false;
    mocks.errorMessage = null;
    mocks.result = null;
    mocks.nextInstallment = { id: "installment-next", dueAt: "2026-12-15T00:00:00.000Z" };
  });

  afterEach(cleanup);

  it("shows the itemized approved cost and both payment choices", () => {
    renderWallet();
    expect(screen.getByText(/Data Base I/)).toBeDefined();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "SPAN" &&
          element.textContent.includes("6 hours") &&
          element.textContent.includes("100.00") &&
          element.textContent.includes("600.00"),
      ),
    ).toBeDefined();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "P" &&
          element.textContent.includes("Next installment due December 15, 2026"),
      ),
    ).toBeDefined();

    expect(screen.getByText("Awaiting Payment Choice")).toBeDefined();
    const payNowButton = screen.getByRole("button", { name: "Pay now with wallet" });
    expect(payNowButton.classList.contains("bg-accent")).toBe(true);
    expect(payNowButton.classList.contains("text-white")).toBe(true);
    fireEvent.click(payNowButton);
    expect(mocks.payMutate).toHaveBeenCalledWith("approved-request-92");

    fireEvent.click(screen.getByRole("button", { name: "Add to next installment" }));
    expect(mocks.mutate).toHaveBeenCalledWith("approved-request-92");
  });

  it("requires sufficient wallet balance for pay-now and leaves installment choice available", () => {
    mocks.walletBalance = 999;
    renderWallet();
    expect(screen.getByText(/Wallet payment needs.*1,000\.00/)).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Pay now with wallet" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "Add to next installment" }).hasAttribute("disabled"),
    ).toBe(false);
  });

  it("shows paid, deferred, and recoverable failure outcomes", () => {
    mocks.payErrorMessage = "Your wallet balance is not enough to pay this request.";
    const failed = renderWallet();
    expect(screen.getByRole("alert").textContent).toContain("wallet balance is not enough");
    failed.unmount();

    mocks.payErrorMessage = null;
    mocks.payResult = {
      requestId: "approved-request-92",
      amount: 1000,
      resultingBalance: 500,
      activatedCourses: ["CSEN 501", "MATH 501"],
    };
    const paid = renderWallet();
    expect(screen.getByRole("status").textContent).toContain("paid from your wallet");
    expect(screen.getByRole("status").textContent).toContain("balance is now EGP 500.00");
    paid.unmount();

    mocks.payResult = null;
    mocks.result = {
      requestId: "approved-request-92",
      amount: 1000,
      installmentDueAt: "2026-12-15T00:00:00.000Z",
      activatedCourses: ["CSEN 501", "MATH 501"],
    };
    renderWallet();
    expect(screen.getByRole("status").textContent).toContain("outstanding charge");
    expect(screen.getByRole("status").textContent).toContain("December 15, 2026");
    expect(screen.getByRole("status").textContent).toContain("CSEN 501, MATH 501 are active");
  });

  it("disables choices while pending and installment confirmation when no due date exists", () => {
    mocks.isPending = true;
    const pending = renderWallet();
    expect(screen.getByRole("button", { name: "Confirming…" }).hasAttribute("disabled")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Pay now with wallet" }).hasAttribute("disabled"),
    ).toBe(true);
    pending.unmount();

    mocks.isPending = false;
    mocks.nextInstallment = null;
    renderWallet();
    expect(
      screen.getByText("No upcoming installment is available for this charge yet."),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Add to next installment" }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("does not expose the confirmation button to other roles", () => {
    mocks.role = "normal-student";
    renderWallet();
    expect(screen.queryByRole("button", { name: "Add to next installment" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pay now with wallet" })).toBeNull();
  });
});
