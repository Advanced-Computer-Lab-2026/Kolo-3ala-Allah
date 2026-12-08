// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RoomResult } from "./components/RoomResult";
import type { AvailableRoom } from "../../shared/api/rooms";

afterEach(cleanup);
const room: AvailableRoom = {
  id: "fictional-delivery-room",
  code: "DEMO-101",
  building: "Fictional campus",
  capacity: 8,
  facilities: [],
  intervals: [{ startsAt: "2030-01-02T08:00:00.000Z", endsAt: "2030-01-02T10:00:00.000Z" }],
};
const props = {
  room,
  duration: 60,
  attendance: 4,
  policy: {
    incrementMinutes: 30,
    maxDurationMinutes: 120,
    advanceDays: 14,
    maxUpcomingBookings: 3,
  },
  now: Date.parse("2030-01-01T06:00:00Z"),
  disabled: false,
  onSelect: vi.fn(),
};

it("explains a newly occupied future selection accurately and requires another available time", () => {
  const view = render(<RoomResult {...props} />);
  const start = screen.getByLabelText("Start time for DEMO-101 (Cairo)");
  fireEvent.change(start, { target: { value: "2030-01-02T08:00:00.000Z" } });
  view.rerender(
    <RoomResult
      {...props}
      room={{
        ...room,
        intervals: [{ startsAt: "2030-01-02T09:00:00.000Z", endsAt: "2030-01-02T11:00:00.000Z" }],
      }}
    />,
  );
  expect(screen.getByRole("option", { name: "Selected time is no longer available" })).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Reserve DEMO-101" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(screen.queryByText("Selected time has passed")).toBeNull();
  fireEvent.change(start, { target: { value: "2030-01-02T09:00:00.000Z" } });
  expect(
    (screen.getByRole("button", { name: "Reserve DEMO-101" }) as HTMLButtonElement).disabled,
  ).toBe(false);
});

it("continues to identify a selection that actually passed as time advances", () => {
  const view = render(<RoomResult {...props} />);
  fireEvent.change(screen.getByLabelText("Start time for DEMO-101 (Cairo)"), {
    target: { value: "2030-01-02T08:00:00.000Z" },
  });
  view.rerender(<RoomResult {...props} now={Date.parse("2030-01-02T08:00:01Z")} />);
  expect(screen.getByRole("option", { name: "Selected time has passed" })).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Reserve DEMO-101" }) as HTMLButtonElement).disabled,
  ).toBe(true);
});
