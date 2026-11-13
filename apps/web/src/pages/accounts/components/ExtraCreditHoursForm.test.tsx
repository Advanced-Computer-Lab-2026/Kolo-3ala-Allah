// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canRequestExtraCreditHours, ExtraCreditHoursForm } from "./ExtraCreditHoursForm";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  context: {
    studentId: "aaaaaaaaaaaaaaaaaaaaaaaa",
    academicStanding: "good-academic-standing" as const,
    currentCreditHours: 30,
    standardAllowance: 30,
    graduatingWithinOneYear: false,
    maximumTotalHours: 33,
    blockedReason: null as string | null,
    courses: [
      {
        courseCode: "CSEN 301",
        courseName: "Algorithms",
        creditHours: 2,
        classification: "repeated" as const,
        pricePerHour: 1000,
        subtotal: 2000,
      },
      {
        courseCode: "CSEN 401",
        courseName: "Networks",
        creditHours: 3,
        classification: "new" as const,
        pricePerHour: 800,
        subtotal: 2400,
      },
    ],
  },
}));

vi.mock("../../../shared/api/finance", () => ({
  useExtraCreditHoursContext: () => ({
    data: mocks.context,
    isPending: false,
    isError: false,
    error: null,
  }),
  useRequestExtraCreditHours: () => ({
    mutate: mocks.mutate,
    isPending: mocks.isPending,
  }),
}));

afterEach(() => {
  cleanup();
  mocks.mutate.mockReset();
  mocks.isPending = false;
  mocks.context.blockedReason = null;
});

describe("REQ-83 extra credit hours form", () => {
  it("shows the request only to an Advisor for an advising student", () => {
    expect(canRequestExtraCreditHours("advisor", "advising-student")).toBe(true);
    expect(canRequestExtraCreditHours("coordinator", "advising-student")).toBe(false);
    expect(canRequestExtraCreditHours("administrator", "advising-student")).toBe(false);
    expect(canRequestExtraCreditHours("advising-student", "advising-student")).toBe(false);
    expect(canRequestExtraCreditHours("advisor", "normal-student")).toBe(false);
  });

  it("shows only the server-provided selectable courses with their classifications", () => {
    render(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    expect(screen.getByRole("checkbox", { name: /CSEN 301.*Repeated/ })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /CSEN 401.*New/ })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /CSEN 101/ })).toBeNull();
  });

  it("submits the selected courses and requested hours", () => {
    render(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    expect(screen.getByText(/Repeated/)).toBeTruthy();
    expect(screen.getByText(/1,000 EGP per hour/)).toBeTruthy();
    expect(screen.getByText(/800 EGP per hour/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /CSEN 401/ }));
    fireEvent.change(screen.getByLabelText("Requested hours"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Request extra credit hours" }));
    expect(mocks.mutate).toHaveBeenCalledWith(
      { courseCodes: ["CSEN 401"], requestedHours: 3 },
      expect.any(Object),
    );
  });

  it("disables submit and course selection while the request is pending", () => {
    mocks.isPending = true;
    render(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    expect(screen.getByRole("button", { name: "Requesting..." }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("group", { name: "Courses" }).hasAttribute("disabled")).toBe(true);
  });

  it("shows a pending success result and a policy error without clearing the form", () => {
    mocks.mutate.mockImplementation((_input, options) => {
      options.onSuccess({
        status: "pending",
        requestedHours: 3,
        totalCost: 2400,
        courses: [{ courseCode: "CSEN 401" }],
      });
    });
    const view = render(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    fireEvent.click(screen.getByRole("checkbox", { name: /CSEN 401/ }));
    fireEvent.change(screen.getByLabelText("Requested hours"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Request extra credit hours" }));
    expect(screen.getByRole("status").textContent).toMatch(/Status: pending/);

    mocks.mutate.mockImplementation((_input, options) => {
      options.onError(
        new Error(
          "Requested extra hours would exceed the standard allowance by more than 3 hours.",
        ),
      );
    });
    view.rerender(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    fireEvent.click(screen.getByRole("button", { name: "Request extra credit hours" }));
    expect(screen.getByRole("alert").textContent).toMatch(/standard allowance/);
    expect((screen.getByLabelText("Requested hours") as HTMLInputElement).value).toBe("3");

    mocks.mutate.mockImplementation((_input, options) => {
      options.onError(new Error("Requested extra hours would exceed 34 total hours."));
    });
    fireEvent.click(screen.getByRole("button", { name: "Request extra credit hours" }));
    expect(screen.getByRole("alert").textContent).toMatch(/34 total hours/);
  });

  it("shows the probation restriction and does not submit", () => {
    mocks.context.blockedReason = "Probation students cannot receive extra credit hours.";
    render(<ExtraCreditHoursForm studentId="aaaaaaaaaaaaaaaaaaaaaaaa" />);
    expect(screen.getByRole("alert").textContent).toMatch(/Probation/);
    expect(screen.queryByRole("button", { name: "Request extra credit hours" })).toBeNull();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });
});
