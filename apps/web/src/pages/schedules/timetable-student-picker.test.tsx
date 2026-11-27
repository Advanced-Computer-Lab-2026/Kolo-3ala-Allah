// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { SchedulesPage } from "./SchedulesPage";

const mockAccount = vi.hoisted(() => ({
  data: { role: "coordinator", id: "coordinator-1", name: "Coordinator" },
}));

const mockStudents = vi.hoisted(() => ({
  data: [
    {
      id: "student-adv-1",
      fullName: "Laila Fictional",
      studentId: "64-10001",
      studentType: "advising-student" as const,
    },
    {
      id: "student-norm-1",
      fullName: "Karim Example",
      studentId: "64-20002",
      studentType: "normal-student" as const,
    },
  ],
  isPending: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock("../accounts/session", () => ({ useAccount: () => mockAccount }));

vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => mockStudents,
  useWeeklySchedule: () => ({ data: undefined, isPending: true, isError: false, refetch: vi.fn() }),
  scheduleUnavailableMessages: {},
}));

vi.mock("../advising/components/StudentPreferencesCard", () => ({
  StudentPreferencesCard: () => null,
}));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

function renderPage(path = "/timetable") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/timetable"
            element={
              <>
                <SchedulesPage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Staff timetable student picker", () => {
  afterEach(cleanup);

  it("lists the available students and filters them by name or ID", () => {
    renderPage();
    const list = screen.getByRole("list", { name: "Students" });
    expect(within(list).getAllByRole("button")).toHaveLength(2);
    expect(screen.getByText("2 students")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Search students by name or ID"), {
      target: { value: "20002" },
    });
    expect(within(list).getAllByRole("button")).toHaveLength(1);
    expect(within(list).getByText("Karim Example")).toBeDefined();
    expect(screen.getByText("Showing 1 of 2 students")).toBeDefined();
  });

  it("filters by student type and recovers from an empty search", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Advising" }));
    const list = screen.getByRole("list", { name: "Students" });
    expect(within(list).getAllByRole("button")).toHaveLength(1);
    expect(within(list).getByText("Laila Fictional")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Search students by name or ID"), {
      target: { value: "nobody" },
    });
    expect(screen.getByText("No students match this search.")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      within(screen.getByRole("list", { name: "Students" })).getAllByRole("button"),
    ).toHaveLength(2);
  });

  it("selects a student through the URL and shows the compact switcher", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Laila Fictional/ }));
    expect(screen.getByTestId("location").textContent).toBe("?student=student-adv-1");
    expect(screen.queryByRole("list", { name: "Students" })).toBeNull();

    const switcher = screen.getByRole("combobox", { name: "Student" }) as HTMLSelectElement;
    expect(switcher.value).toBe("student-adv-1");
    fireEvent.change(switcher, { target: { value: "student-norm-1" } });
    expect(screen.getByTestId("location").textContent).toBe("?student=student-norm-1");

    fireEvent.click(screen.getByRole("button", { name: "All students" }));
    expect(screen.getByTestId("location").textContent).toBe("");
    expect(screen.getByRole("list", { name: "Students" })).toBeDefined();
  });
});
