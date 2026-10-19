// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WalletPage } from "./WalletPage";

const mocks = vi.hoisted(() => ({
  role: "advising-student",
  walletData: {
    balance: 500,
    transactions: [
      {
        id: "tx-1",
        amount: 500,
        type: "refund-credit",
        occurredAt: "2026-10-15T10:00:00.000Z",
        related: {
          type: "request",
          id: "req-drop-1",
          label: "Course drop refund",
        },
        resultingBalance: 500,
      },
    ],
  },
  extraHoursRequests: [
    {
      id: "req-1",
      studentId: "student-1",
      academicTermId: "fall-2026",
      requestedHours: 3,
      courses: [
        {
          courseCode: "CSEN 501",
          courseName: "Algorithms",
          creditHours: 3,
          courseType: "new",
          pricePerHour: 1500,
          subtotal: 4500,
        },
      ],
      totalCost: 4500,
      status: "Awaiting Payment Choice",
      createdAt: "2026-10-18T10:00:00.000Z",
      approvedAt: "2026-10-18T11:00:00.000Z",
      coordinatorNote: "Approved for graduation track",
    },
  ],
  deferredCharges: [
    {
      id: "charge-1",
      studentId: "student-1",
      extraHoursRequestId: "req-0",
      installmentId: "inst-fall-2026-2",
      installmentName: "Installment 2 - Fall 2026",
      amount: 3000,
      status: "outstanding",
      reference: "DEF-2026-1001",
      confirmedAt: "2026-10-17T12:00:00.000Z",
      notes: "Deferred to next university installment",
    },
  ],
  mutateAsync: vi.fn(),
  isPending: false,
}));

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: mocks.role } }),
}));

vi.mock("../../shared/api/finance", () => ({
  useWallet: () => ({
    data: mocks.walletData,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useExtraHoursRequests: () => ({
    data: mocks.extraHoursRequests,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useDeferredCharges: () => ({
    data: mocks.deferredCharges,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useConfirmInstallment: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: mocks.isPending,
  }),
}));

describe("WalletPage REQ-92 Extra Hours Installment Deferral", () => {
  beforeEach(() => {
    mocks.role = "advising-student";
    mocks.mutateAsync = vi.fn().mockResolvedValue({
      message: "Confirmed! Extra-hours amount deferred to next installment.",
      charge: {
        id: "charge-new",
        amount: 4500,
        installmentName: "Installment 2 - Fall 2026",
      },
      request: {
        id: "req-1",
        status: "Deferred to Next Installment",
      },
    });
    mocks.isPending = false;
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders extra-hours request awaiting payment choice with course details and cost", () => {
    render(
      <MemoryRouter>
        <WalletPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Wallet & Deferred Charges")).toBeDefined();
    expect(screen.getByText("3 Extra Credit Hours")).toBeDefined();
    expect(screen.getByText("CSEN 501")).toBeDefined();
    expect(screen.getByText("Algorithms")).toBeDefined();
    expect(screen.getByText("Coordinator Note: “Approved for graduation track”")).toBeDefined();
    expect(screen.getByText("Awaiting Payment Choice")).toBeDefined();
    expect(screen.getByTestId("btn-open-confirm-installment")).toBeDefined();
  });

  it("renders deferred charges section with outstanding installment charges", () => {
    render(
      <MemoryRouter>
        <WalletPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Next-Installment Deferred Charges")).toBeDefined();
    expect(screen.getByText("DEF-2026-1001")).toBeDefined();
    expect(screen.getByText("Installment 2 - Fall 2026")).toBeDefined();
    expect(screen.getByText("Outstanding")).toBeDefined();
  });

  it("opens confirmation modal when clicking confirm button and submits confirmation", async () => {
    render(
      <MemoryRouter>
        <WalletPage />
      </MemoryRouter>,
    );

    const openBtn = screen.getByTestId("btn-open-confirm-installment");
    fireEvent.click(openBtn);

    // Modal is opened
    expect(screen.getByText("Confirm Installment Deferral")).toBeDefined();
    expect(
      screen.getByText(
        /Confirmation creates an outstanding deferred charge linked to the next installment and immediately activates the approved hours/i,
      ),
    ).toBeDefined();

    const submitBtn = screen.getByTestId("btn-submit-confirm-installment");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mocks.mutateAsync).toHaveBeenCalledWith("req-1");
    });

    expect(
      await screen.findByText("Confirmed! Extra-hours amount deferred to next installment."),
    ).toBeDefined();
  });

  it("handles confirmation error gracefully", async () => {
    mocks.mutateAsync = vi
      .fn()
      .mockRejectedValue(new Error("Network timeout or concurrency error"));

    render(
      <MemoryRouter>
        <WalletPage />
      </MemoryRouter>,
    );

    const openBtn = screen.getByTestId("btn-open-confirm-installment");
    fireEvent.click(openBtn);

    const submitBtn = screen.getByTestId("btn-submit-confirm-installment");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mocks.mutateAsync).toHaveBeenCalledWith("req-1");
    });

    expect(await screen.findByText("Network timeout or concurrency error")).toBeDefined();
  });

  it("redirects non-advising students away from wallet page", () => {
    mocks.role = "regular-student";

    render(
      <MemoryRouter>
        <WalletPage />
      </MemoryRouter>,
    );

    expect(screen.queryByText("Wallet & Deferred Charges")).toBeNull();
  });
});
