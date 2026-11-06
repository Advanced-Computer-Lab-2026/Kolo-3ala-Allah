// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExtraHoursSearchPage } from "./ExtraHoursSearchPage";

const mocks = vi.hoisted(() => ({
  role: "coordinator",
  searched: null as string | null,
  filters: {} as {
    advisorId?: string;
    decision?: string;
    settlementOption?: string;
    settlementStatus?: string;
  },
}));

const pendingRequest = {
  id: "request-pending",
  student: { id: "student-a", fullName: "Mariam Example", studentId: "64-12345" },
  advisor: { id: "advisor-1", fullName: "Dr. Nour" },
  academicTermId: "term-1",
  status: "pending" as const,
  decision: "pending" as const,
  settlementOption: null,
  settlementStatus: null,
  requestedHours: 3,
  courses: [
    {
      courseCode: "CSEN 401",
      courseName: "Algorithms",
      creditHours: 3,
      classification: "new" as const,
      pricePerHour: 800,
      subtotal: 2400,
    },
  ],
  totalCost: 2400,
  submittedAt: "2026-11-06T08:00:00.000Z",
};

const deferredRequest = {
  ...pendingRequest,
  id: "request-deferred",
  status: "deferred" as const,
  decision: "approved" as const,
  settlementOption: "next-installment" as const,
  settlementStatus: "outstanding" as const,
  courses: [
    {
      courseCode: "MATH 301",
      courseName: "Calculus",
      creditHours: 4,
      classification: "repeated" as const,
      pricePerHour: 1000,
      subtotal: 4000,
    },
  ],
  requestedHours: 4,
  totalCost: 4000,
};

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: mocks.role } }),
}));

vi.mock("../../shared/api/finance", () => ({
  useExtraHoursRequestingAdvisors: (studentId: string | null) =>
    studentId
      ? {
          data: [
            { id: "advisor-1", fullName: "Dr. Nour" },
            { id: "advisor-2", fullName: "Former Advisor" },
          ],
          isPending: false,
          isError: false,
        }
      : { data: undefined, isPending: false, isError: false },
  useExtraHoursSearch: (
    studentId: string | null,
    filters: {
      advisorId?: string;
      decision?: string;
      settlementOption?: string;
      settlementStatus?: string;
    } = {},
  ) => {
    mocks.searched = studentId;
    mocks.filters = filters;
    if (studentId === "64-12345" && filters.advisorId === "advisor-2") {
      return { isFetching: false, isError: false, error: null, data: [] };
    }
    if (studentId === "64-12345" && filters.decision === "approved") {
      return { isFetching: false, isError: false, error: null, data: [deferredRequest] };
    }
    if (studentId === "64-12345") {
      return {
        isFetching: false,
        isError: false,
        error: null,
        data: [pendingRequest, deferredRequest],
      };
    }
    if (studentId === "64-00000") {
      return { isFetching: false, isError: false, error: null, data: [] };
    }
    if (studentId === "64-22222") {
      return {
        isFetching: false,
        isError: true,
        error: new Error("Could not search extra-hours requests."),
        data: undefined,
      };
    }
    if (studentId === "64-33333") {
      return { isFetching: true, isError: false, error: null, data: [pendingRequest] };
    }
    return { isFetching: false, isError: false, error: null, data: undefined };
  },
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <ExtraHoursSearchPage />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  mocks.role = "coordinator";
  mocks.searched = null;
  mocks.filters = {};
});

describe("REQ-85 extra-hours search", () => {
  it("lets a Coordinator search by student ID and shows every matching request", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(mocks.searched).toBe("64-12345");
    expect(screen.getAllByRole("heading", { name: "Mariam Example" })).toHaveLength(2);
    expect(screen.getAllByText("Student ID").length).toBeGreaterThan(0);
    expect(screen.getAllByText("64-12345").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);
    expect(screen.getByText("Deferred")).toBeTruthy();
    expect(screen.getByText(/CSEN 401/)).toBeTruthy();
    expect(screen.getByText(/MATH 301/)).toBeTruthy();
  });

  it.each(["advisor", "administrator", "normal-student", "advising-student"])(
    "does not show the search to %s",
    (role) => {
      mocks.role = role;
      renderPage();
      expect(screen.queryByLabelText("Requesting Advisor")).toBeNull();
      expect(screen.queryByLabelText("Student ID")).toBeNull();
      expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    },
  );

  it("rejects an empty or malformed student ID before searching", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter a student ID.");
    expect(mocks.searched).toBeNull();

    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter a student ID.");

    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("alert").textContent).toContain("XX-XXXX");
    expect(mocks.searched).toBeNull();
  });

  it("shows an empty result and a server error without a previous student's request", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-00000" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("status").textContent).toContain(
      "No extra-hours requests found for this student ID.",
    );
    expect(screen.queryByText("Deferred")).toBeNull();

    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-22222" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Could not search extra-hours requests.",
    );
    expect(screen.queryByText("Mariam Example")).toBeNull();
  });

  it("keeps the entered student ID visible and disables search while a request is pending", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-33333" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByLabelText("Student ID").getAttribute("value")).toBe("64-33333");
    expect(screen.getByRole("button", { name: "Searching…" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Searching extra-hours requests…");
    expect(screen.queryByText("Mariam Example")).toBeNull();
  });

  it("clears the student ID and the previous result", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Student ID").getAttribute("value")).toBe("");
    expect(screen.queryByText("Mariam Example")).toBeNull();
    expect(mocks.searched).toBeNull();
  });
});

describe("REQ-86 extra-hours filters", () => {
  it("shows the four filters and sends the selected values with the student search", () => {
    renderPage();
    expect(screen.getByRole("option", { name: "Approved" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Add to next installment" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Awaiting payment choice" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Pay now" })).toBeNull();
    expect(screen.getByRole("option", { name: "Outstanding" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Dr. Nour" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("option", { name: "Dr. Nour" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Former Advisor" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Unrelated Advisor" })).toBeNull();
    expect(screen.getAllByText("Not selected").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Add to next installment").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Requesting Advisor"), {
      target: { value: "advisor-1" },
    });
    fireEvent.change(screen.getByLabelText("Coordinator decision"), {
      target: { value: "approved" },
    });
    fireEvent.change(screen.getByLabelText("Settlement option"), {
      target: { value: "next-installment" },
    });
    fireEvent.change(screen.getByLabelText("Settlement status"), {
      target: { value: "outstanding" },
    });

    expect(mocks.searched).toBe("64-12345");
    expect(mocks.filters).toEqual({
      advisorId: "advisor-1",
      decision: "approved",
      settlementOption: "next-installment",
      settlementStatus: "outstanding",
    });
    expect(screen.getByText(/MATH 301/)).toBeTruthy();
    expect(screen.queryByText(/CSEN 401/)).toBeNull();
  });

  it("shows a filter-specific empty state and restores the student result when filters are cleared", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "64-12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(screen.getByLabelText("Requesting Advisor"), {
      target: { value: "advisor-2" },
    });
    expect(screen.getByRole("status").textContent).toContain(
      "No extra-hours requests match these filters.",
    );
    expect(screen.queryByText("Mariam Example")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByLabelText("Student ID").getAttribute("value")).toBe("64-12345");
    expect(screen.getByText(/CSEN 401/)).toBeTruthy();
    expect(screen.getByText(/MATH 301/)).toBeTruthy();
    expect(mocks.filters).toEqual({});
  });
});
