// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudentScheduleView } from "./queries";
import { SchedulePage } from "./SchedulePage";

const mocks = vi.hoisted(() => ({
  useMySchedule: vi.fn(),
  useWeeklySchedule: vi.fn<() => unknown>(() => ({ data: null })),
}));
vi.mock("./components/GoogleCalendarPanel", () => ({ GoogleCalendarPanel: () => null }));
vi.mock("./queries", () => ({ useMySchedule: mocks.useMySchedule }));
vi.mock("../../shared/api/schedules", () => ({ useWeeklySchedule: mocks.useWeeklySchedule }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("registered course details", () => {
  it("displays every repeated weekly meeting with its session number and location", () => {
    const lectureOne = {
      type: "lecture" as const,
      groupNumber: "L1",
      sessionNumber: 1,
      day: "Sunday" as const,
      startTime: "08:30",
      endTime: "10:00",
      room: "C1.101",
      instructor: "Dr. Ali",
    };
    const lectureTwo = {
      ...lectureOne,
      groupNumber: "L1",
      sessionNumber: 2,
      day: "Tuesday" as const,
      startTime: "10:15",
      endTime: "11:45",
      room: "C1.102",
      instructor: "Dr. Ali",
    };
    const schedule: StudentScheduleView = {
      studentUserId: "student-1",
      studentId: "64-10001",
      studentName: "Normal Student",
      studentRole: "normal-student",
      academicTermId: "term-1",
      scheduleGroupId: "1",
      status: "schedule-assigned",
      totalCreditHours: 4,
      registeredCourses: [
        {
          courseCode: "CSEN 501",
          courseTitle: "Database Systems",
          creditHours: 4,
          courseType: "core",
          lecture: lectureOne,
          tutorial: null,
          lab: null,
          slots: [lectureOne, lectureTwo],
        },
      ],
    };
    mocks.useMySchedule.mockReturnValue({
      data: schedule,
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });

    render(<SchedulePage />);

    expect(screen.getByText("Lecture · Session 1")).toBeTruthy();
    expect(screen.getByText("Lecture · Session 2")).toBeTruthy();
    expect(screen.getByText("Sunday, 08:30 – 10:00")).toBeTruthy();
    expect(screen.getByText("Tuesday, 10:15 – 11:45")).toBeTruthy();
    expect(screen.getByText("C1.101")).toBeTruthy();
    expect(screen.getByText("C1.102")).toBeTruthy();
  });
});

describe("schedule context", () => {
  it.each([
    ["ready-for-student-review", "Not final · awaiting completion and processing"],
    ["draft", "Not final · awaiting completion and processing"],
    ["change-request-pending", "Not final · awaiting completion and processing"],
    ["pending-approval", "Not final · awaiting completion and processing"],
    ["awaiting-payment-choice", "Not final · awaiting completion and processing"],
    ["deferred-to-next-installment", "Not final · awaiting completion and processing"],
    ["ready-to-process", "Not final · awaiting completion and processing"],
    ["reopened", "Not final · awaiting completion and processing"],
    ["processed", "Processed and validated"],
  ] as const)("describes advising status %s accurately", (status, explanation) => {
    mocks.useMySchedule.mockReturnValue({
      data: {
        studentUserId: "student-1",
        studentId: "64-10001",
        studentName: "Student",
        studentRole: "advising-student",
        academicTermId: "term-1",
        scheduleGroupId: null,
        status,
        totalCreditHours: 0,
        registeredCourses: [],
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    render(<SchedulePage />);
    expect(screen.getByText(explanation)).toBeTruthy();
    expect(screen.getByText("Advising schedule")).toBeTruthy();
    expect(screen.queryByText("Standard Cohort")).toBeNull();
    expect(screen.queryByText(/term-1/)).toBeNull();
  });
});

it("shows a matching readable academic term instead of its ID", () => {
  mocks.useMySchedule.mockReturnValue({
    data: {
      studentUserId: "student-1",
      studentId: "64-10001",
      studentName: "Student",
      studentRole: "normal-student",
      academicTermId: "term-1",
      scheduleGroupId: "1",
      status: "schedule-assigned",
      totalCreditHours: 0,
      registeredCourses: [],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.useWeeklySchedule.mockReturnValue({
    data: { schedule: { term: { id: "term-1", name: "Winter", academicYear: "2026/2027" } } },
  });
  render(<SchedulePage />);
  expect(screen.getByText("Winter · 2026/2027")).toBeTruthy();
  expect(screen.queryByText(/term-1/)).toBeNull();
});

it("offers a retry when term details cannot be loaded", () => {
  const retry = vi.fn();
  mocks.useMySchedule.mockReturnValue({
    data: {
      studentUserId: "student-1",
      studentId: "64-10001",
      studentName: "Student",
      studentRole: "normal-student",
      academicTermId: "term-1",
      scheduleGroupId: "1",
      status: "schedule-assigned",
      totalCreditHours: 0,
      registeredCourses: [],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.useWeeklySchedule.mockReturnValue({ data: null, isError: true, refetch: retry });
  render(<SchedulePage />);
  expect(screen.getByText("Term unavailable")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry term details" }));
  expect(retry).toHaveBeenCalledOnce();
});
