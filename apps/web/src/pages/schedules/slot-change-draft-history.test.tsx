// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SchedulePage } from "./SchedulePage";

const mocks = vi.hoisted(() => ({
  useMySchedule: vi.fn(),
  useWeeklySchedule: vi.fn(),
  useMySlotChangeRequests: vi.fn(),
  createSlotChangeRequest: vi.fn(),
  withdrawSlotChangeRequest: vi.fn(),
}));
vi.mock("./queries", () => ({ useMySchedule: mocks.useMySchedule }));
vi.mock("../../shared/api/schedules", () => ({ useWeeklySchedule: mocks.useWeeklySchedule }));
vi.mock("../../shared/api/requests", () => ({
  useMySlotChangeRequests: mocks.useMySlotChangeRequests,
  createSlotChangeRequest: mocks.createSlotChangeRequest,
}));
vi.mock("../../shared/api/slot-change-requests", () => ({
  withdrawSlotChangeRequest: mocks.withdrawSlotChangeRequest,
}));

const slot = {
  id: "CSEN 501:lecture-1",
  courseCode: "CSEN 501",
  courseName: "Database Systems",
  component: "lecture",
  groupNumber: "1",
  sessionNumber: 1,
  day: 1,
  startTime: "08:30",
  endTime: "10:00",
  room: "Fictional room",
  instructor: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.useMySchedule.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: true,
    error: new Error("Your schedule draft is not ready for review."),
    refetch: vi.fn(),
  });
  mocks.useWeeklySchedule.mockReturnValue({
    data: {
      student: { id: "student-1", studentType: "advising-student" },
      availability: "not-released",
      schedule: null,
    },
  });
  mocks.useMySlotChangeRequests.mockReturnValue({
    data: [
      {
        id: "request-1",
        academicTermId: "term-1",
        scheduleId: "schedule-1",
        scheduleRevision: 1,
        course: { code: slot.courseCode, name: slot.courseName },
        componentType: slot.component,
        currentSlot: slot,
        replacementSlot: null,
        preferenceNote: "Prefer Tuesday.",
        responseNote: null,
        submittedAt: "2026-11-13T12:00:00.000Z",
        status: "Pending",
      },
    ],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.withdrawSlotChangeRequest.mockResolvedValue({ id: "request-1", status: "Withdrawn" });
});
afterEach(cleanup);

describe("slot-change history independent of schedule release", () => {
  it.each(["not-released", "no-schedule", "no-current-term"])(
    "keeps request history and withdrawal available when the schedule is %s",
    async (availability) => {
      mocks.useWeeklySchedule.mockReturnValue({
        data: {
          student: { id: "student-1", studentType: "advising-student" },
          availability,
          schedule: null,
        },
      });
      render(<SchedulePage />);
      expect(screen.getByRole("heading", { name: "Schedule not available" })).toBeTruthy();
      expect(screen.getByRole("region", { name: "Slot-change requests" })).toBeTruthy();
      expect(screen.getByText("Prefer Tuesday.")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Request Change" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Withdraw" }));
      await waitFor(() => expect(screen.getByText("Withdrawn", { exact: true })).toBeTruthy());
      expect(mocks.withdrawSlotChangeRequest).toHaveBeenCalledWith("request-1");
    },
  );

  it("does not show advising request history to a normal student", () => {
    mocks.useWeeklySchedule.mockReturnValue({
      data: {
        student: { id: "normal-1", studentType: "normal-student" },
        availability: "no-schedule",
        schedule: null,
      },
    });
    render(<SchedulePage />);
    expect(screen.queryByRole("region", { name: "Slot-change requests" })).toBeNull();
    expect(mocks.useMySlotChangeRequests).not.toHaveBeenCalled();
  });
});
