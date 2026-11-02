// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WalletPage } from "./WalletPage";

const mocks = vi.hoisted(() => ({
  role: "advising-student",
  mutate: vi.fn(),
  isPending: false,
  isError: false,
  errorMessage: null as string | null,
  result: null as null | {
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
    data: { balance: 450, currency: "EGP", transactions: [] },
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
}));

function renderWallet() {
  return render(
    <MemoryRouter initialEntries={["/wallet"]}>
      <WalletPage />
    </MemoryRouter>,
  );
}

describe("REQ-92 wallet confirmation", () => {
  beforeEach(() => {
    mocks.role = "advising-student";
    mocks.mutate.mockClear();
    mocks.isPending = false;
    mocks.isError = false;
    mocks.errorMessage = null;
    mocks.result = null;
    mocks.nextInstallment = { id: "installment-next", dueAt: "2026-12-15T00:00:00.000Z" };
  });

  afterEach(cleanup);

  it("shows the itemized approved cost and confirms adding it to the next installment", () => {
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

    const confirmButton = screen.getByRole("button", { name: "Add to next installment" });
    expect(confirmButton.classList.contains("bg-accent")).toBe(true);
    expect(confirmButton.classList.contains("text-white")).toBe(true);
    fireEvent.click(confirmButton);

    expect(mocks.mutate).toHaveBeenCalledWith("approved-request-92");
  });

  it("disables confirmation while pending or when no upcoming installment exists", () => {
    mocks.isPending = true;
    const pending = renderWallet();
    expect(screen.getByRole("button", { name: "Confirming…" }).hasAttribute("disabled")).toBe(true);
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

  it("shows a recoverable error and a successful outstanding-charge confirmation", () => {
    mocks.isError = true;
    mocks.errorMessage = "No upcoming university installment was found.";
    const failed = renderWallet();
    expect(screen.getByRole("alert").textContent).toContain("No upcoming university installment");
    failed.unmount();

    mocks.isError = false;
    mocks.errorMessage = null;
    mocks.result = {
      amount: 1000,
      installmentDueAt: "2026-12-15T00:00:00.000Z",
      activatedCourses: ["CSEN 501", "MATH 501"],
    };
    renderWallet();
    expect(screen.getByRole("status").textContent).toContain("outstanding charge");
    expect(screen.getByRole("status").textContent).toContain("December 15, 2026");
    expect(screen.getByRole("status").textContent).toContain("CSEN 501, MATH 501 are active");
  });

  it("does not expose the confirmation button to other roles", () => {
    mocks.role = "normal-student";
    renderWallet();
    expect(screen.queryByRole("button", { name: "Add to next installment" })).toBeNull();
  });
});
