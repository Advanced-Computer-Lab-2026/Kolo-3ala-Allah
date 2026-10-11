// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudentScheduleView } from "./queries";
import { SchedulePage } from "./SchedulePage";

const mocks = vi.hoisted(() => ({ useMySchedule: vi.fn() }));
vi.mock("./queries", () => ({ useMySchedule: mocks.useMySchedule }));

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
    expect(screen.getAllByText("C1.101")).toHaveLength(2);
    expect(screen.getAllByText("C1.102")).toHaveLength(2);
  });
});
