// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SessionCard, formatDuration } from "./SessionCard";
import { calendarRows } from "../../pages/schedules/calendar";
import type { CalendarSession } from "../api/schedules";

const session: CalendarSession = {
  id: "1",
  courseCode: "CSEN 501",
  courseName: "Database Systems",
  component: "lab",
  groupNumber: "L1",
  sessionNumber: 2,
  day: 0,
  startTime: "08:30",
  endTime: "08:45",
  room: "Lab 1",
  instructor: "Dr. Example",
};
afterEach(cleanup);
it("opens full meeting details from a compact short calendar tile and returns focus on Escape", () => {
  expect(calendarRows([session])[0]?.height).toBeGreaterThanOrEqual(104);
  render(<SessionCard session={session} style={{ gridRow: "1 / 2" }} />);
  const button = screen.getByRole("button", {
    name: /view details for CSEN 501.*Database Systems.*lab.*Sunday.*08:30 to 08:45.*Lab 1.*group L1/i,
  });
  button.focus();
  fireEvent.click(button);
  const dialog = screen.getByRole("dialog", { name: "CSEN 501 · Database Systems" });
  expect(dialog.textContent).toContain("Dr. Example");
  expect(dialog.textContent).toContain("Session 2");
  expect(dialog.textContent).toContain("15 min");
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(button);
});
it("keeps full meeting information visible in the day list", () => {
  render(<SessionCard session={session} />);
  expect(screen.getByText("Database Systems")).toBeTruthy();
  expect(screen.getByText("Dr. Example")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
it("formats session lengths and skips unparseable or reversed times", () => {
  expect(formatDuration("08:30", "10:00")).toBe("1 h 30 min");
  expect(formatDuration("10:00", "12:00")).toBe("2 h");
  expect(formatDuration("10:00", "09:00")).toBeUndefined();
  expect(formatDuration("soon", "10:00")).toBeUndefined();
});
