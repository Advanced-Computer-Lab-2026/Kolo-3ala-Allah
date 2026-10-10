// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import { SchedulesPage } from "./SchedulesPage";
import type { WeeklySchedule } from "../../shared/api/schedules";

const mockAccount = vi.hoisted(() => ({
  data: { role: "advisor", id: "advisor-1", name: "Advisor" } as {
    role: string;
    id: string;
    name: string;
  } | null,
}));

const mockSchedule = vi.hoisted(() => ({
  data: null as WeeklySchedule | null,
  isPending: false,
  isError: false,
}));

const mockStudents = vi.hoisted(() => ({
  data: [
    {
      id: "student-adv-1",
      fullName: "Advising Student One",
      studentId: "64-10001",
      studentType: "advising-student" as const,
    },
    {
      id: "student-norm-1",
      fullName: "Normal Student One",
      studentId: "64-20002",
      studentType: "normal-student" as const,
    },
  ],
  isPending: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock("../accounts/session", () => ({
  useAccount: () => mockAccount,
}));

vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => mockStudents,
  useWeeklySchedule: () => mockSchedule,
  scheduleUnavailableMessages: {
    "not-released": "Your schedule is not released.",
    "no-current-term": "No current term.",
    "no-schedule": "No schedule has been generated yet.",
  },
}));

vi.mock("../advising/components/StudentPreferencesCard", () => ({
  StudentPreferencesCard: ({ studentId }: { studentId: string }) => (
    <div data-testid="student-preferences-card" data-student-id={studentId}>
      Submitted Scheduling Preferences for {studentId}
    </div>
  ),
}));

describe("REQ-58 Advisor / Coordinator draft schedule preferences view", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders StudentPreferencesCard when staff selects an advising student", () => {
    mockAccount.data = { role: "advisor", id: "advisor-1", name: "Advisor" };
    mockSchedule.data = {
      availability: "available",
      student: {
        id: "student-adv-1",
        fullName: "Advising Student One",
        studentId: "64-10001",
        studentType: "advising-student",
      },
      academicTerm: {
        id: "term-1",
        name: "Winter 2026",
      },
      schedule: {
        id: "sched-1",
        kind: "advising",
        stage: "draft",
        revision: 1,
        blockingIssues: ["Incomplete courses"],
        updatedAt: "2026-10-09T10:00:00.000Z",
        sessions: [],
        daysOff: [],
        term: { id: "term-1", name: "Winter 2026", academicYear: "2026/2027" },
        workflow: { status: "draft" },
      },
    } as unknown as WeeklySchedule;

    render(
      <MemoryRouter initialEntries={["/timetable?student=student-adv-1"]}>
        <Routes>
          <Route path="/timetable" element={<SchedulesPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const card = screen.getByTestId("student-preferences-card");
    expect(card).toBeDefined();
    expect(card.getAttribute("data-student-id")).toBe("student-adv-1");
  });

  it("does not render StudentPreferencesCard when staff selects a normal student", () => {
    mockAccount.data = { role: "coordinator", id: "coord-1", name: "Coordinator" };
    mockSchedule.data = {
      availability: "available",
      student: {
        id: "student-norm-1",
        fullName: "Normal Student One",
        studentId: "64-20002",
        studentType: "normal-student",
      },
      academicTerm: {
        id: "term-1",
        name: "Winter 2026",
      },
      schedule: {
        id: "sched-2",
        kind: "standard",
        stage: "draft",
        revision: 1,
        blockingIssues: [],
        updatedAt: "2026-10-09T10:00:00.000Z",
        sessions: [],
        daysOff: [],
        term: { id: "term-1", name: "Winter 2026", academicYear: "2026/2027" },
        workflow: { status: "draft" },
      },
    } as unknown as WeeklySchedule;

    render(
      <MemoryRouter initialEntries={["/timetable?student=student-norm-1"]}>
        <Routes>
          <Route path="/timetable" element={<SchedulesPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.queryByTestId("student-preferences-card")).toBeNull();
  });
});
