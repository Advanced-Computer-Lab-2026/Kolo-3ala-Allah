// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DestinationGroupCard } from "./DestinationGroupCard";
import type { DestinationGroupSchedule } from "../../../shared/api/requests";

const group: DestinationGroupSchedule = {
  templateId: "template-1",
  groupNumber: "2",
  major: "CS",
  semester: 5,
  academicTermId: "term-1",
  courseCodes: ["CSEN 501"],
  daysOff: [5],
  sessions: [
    {
      id: "slot-1",
      courseCode: "CSEN 501",
      courseName: "Database Systems",
      component: "lecture",
      groupNumber: "2",
      sessionNumber: 1,
      day: 0,
      startTime: "08:30",
      endTime: "10:00",
      room: "C1.101",
      instructor: "Dr. Example",
    },
  ],
};
afterEach(cleanup);
it("keeps selection and session details available while changing display modes", () => {
  const select = vi.fn();
  render(<DestinationGroupCard group={group} onSelectionChange={select} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Request this group" }));
  expect(select).toHaveBeenCalledWith(true);
  expect(screen.getByText(/C1.101/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Day list" }));
  expect(screen.getByRole("button", { name: "Day list" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(screen.getByText("Database Systems")).toBeTruthy();
  expect(screen.getByText("Dr. Example")).toBeTruthy();
});
