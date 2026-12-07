// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { RequestsPage } from "./RequestsPage";

const mocks = vi.hoisted(() => ({ destinations: vi.fn() }));
vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: "coordinator" } }),
}));
vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => ({
    data: [
      {
        id: "u1",
        fullName: "Mona Fictional",
        studentId: "61-1001",
        studentType: "normal-student",
      },
      {
        id: "u2",
        fullName: "Karim Sample",
        studentId: "61-1002",
        studentType: "normal-student",
      },
      {
        id: "u3",
        fullName: "Advising Only",
        studentId: "61-1003",
        studentType: "advising-student",
      },
    ],
    isPending: false,
    isError: false,
  }),
}));
vi.mock("../../shared/api/requests", () => ({
  useEligibleSwapRequests: () => ({ data: [] }),
  useMySwapRequests: () => ({ data: [] }),
  useSwapDestinations: (studentId: string | null, enabled: boolean) =>
    mocks.destinations(studentId, enabled),
  useSubmitSwapRequest: () => ({
    reset: vi.fn(),
    isPending: false,
    isError: false,
  }),
  useWithdrawSwapRequest: () => ({
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
  }),
}));
vi.mock("../../shared/api/marketplace", () => ({
  useCoordinatorMarketplaceMatches: () => ({
    data: {
      items: [],
      page: 1,
      pageSize: 25,
      totalItems: 0,
      totalPages: 0,
      availableTerms: [],
    },
    isPending: false,
    isError: false,
    isPlaceholderData: false,
  }),
}));
vi.mock("../../shared/api/swap-completion", () => ({
  useCompleteSwapRequest: () => ({
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("lists normal students, filters them and opens a student's destinations", () => {
  const loaded = {
    isPending: false,
    isError: false,
    data: {
      student: {
        id: "u2",
        fullName: "Karim Sample",
        studentId: "61-1002",
        studentType: "normal-student",
        currentGroupNumber: "4",
        registeredCourseCodes: ["CSEN 501"],
      },
      term: null,
      destinationGroups: [],
    },
  };
  const idle = { isPending: false, isError: false, data: undefined };
  mocks.destinations.mockImplementation((studentId: string | null) => (studentId ? loaded : idle));
  render(
    <MemoryRouter>
      <RequestsPage />
    </MemoryRouter>,
  );

  const picker = screen.getByRole("region", { name: "Normal students" });
  expect(within(picker).getByRole("button", { name: /Mona Fictional/ })).toBeTruthy();
  expect(within(picker).queryByText("Advising Only")).toBeNull();

  fireEvent.change(screen.getByLabelText("Search by name or student ID"), {
    target: { value: "1002" },
  });
  expect(within(picker).queryByRole("button", { name: /Mona Fictional/ })).toBeNull();
  fireEvent.click(within(picker).getByRole("button", { name: /Karim Sample/ }));

  expect(mocks.destinations).toHaveBeenLastCalledWith("u2", true);
  const switcher = screen.getByLabelText("Normal student") as HTMLSelectElement;
  expect(switcher.value).toBe("u2");
  expect(document.activeElement).toBe(switcher);
  expect(screen.getByText("Group 4")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Normal students" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "All normal students" }));
  expect(screen.getByRole("region", { name: "Normal students" })).toBeTruthy();
  expect((screen.getByLabelText("Search by name or student ID") as HTMLInputElement).value).toBe(
    "1002",
  );
});

it("shows read-only paginated marketplace oversight with no scan control", () => {
  render(
    <MemoryRouter>
      <RequestsPage />
    </MemoryRouter>,
  );

  const section = screen.getByRole("region", {
    name: "Smart Schedule Swap Marketplace",
  });
  expect(within(section).getByText("No marketplace matches yet")).toBeTruthy();
  expect(within(section).getByText("0 matches")).toBeTruthy();
  // Coordinators observe only; they cannot trigger matching or act on a match.
  expect(within(section).queryByRole("button", { name: /check for matches/i })).toBeNull();
  expect(within(section).queryByRole("button", { name: /confirm|decline/i })).toBeNull();
  expect(
    within(section).queryByRole("navigation", {
      name: /marketplace match pages/i,
    }),
  ).toBeNull();
});
