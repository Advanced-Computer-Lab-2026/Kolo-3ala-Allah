// @vitest-environment happy-dom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import type { RoomReservation } from "../../shared/api/rooms";
import { RoomMonthCalendar } from "./components/RoomMonthCalendar";
import { monthCells, moveMonth, reservationsOnDate } from "./month";
import { MyReservationsPage } from "./MyReservationsPage";
import { ReserveRoomPage } from "./ReserveRoomPage";

const account = vi.hoisted(() => ({ role: "normal-student" }));
vi.mock("../accounts/session", () => ({ useAccount: () => ({ data: { role: account.role } }) }));
const clients: QueryClient[] = [];
beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-08T06:00:00Z"));
  account.role = "normal-student";
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
  vi.restoreAllMocks();
});
function mount(page: React.ReactNode, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
function booking(
  id: string,
  startsAt = "2026-12-09T08:00:00Z",
  endsAt = "2026-12-09T09:00:00Z",
): RoomReservation {
  return {
    id,
    roomId: id,
    roomCode: `Fictional ${id}`,
    building: "Fictional campus",
    startsAt,
    endsAt,
    purpose: `Meeting ${id}`,
    attendance: 2,
    status: "confirmed",
    createdAt: null,
    cancelledAt: null,
    cancelledBy: null,
    cancellationReason: null,
    timezone: "Africa/Cairo",
  };
}
it("lays out Saturday-first leap months and clamps month/year transitions", () => {
  expect(monthCells("2028-02-15").filter(Boolean)).toHaveLength(29);
  expect(monthCells("2026-08-01")[0]).toBe("2026-08-01");
  expect(moveMonth("2028-01-31", 1)).toBe("2028-02-29");
  expect(moveMonth("2026-12-31", 1)).toBe("2027-01-31");
});
it("groups by Cairo day and excludes an interval ending at the day's start", () => {
  const records = [
    booking("cross", "2026-12-08T22:30:00Z", "2026-12-08T23:00:00Z"),
    booking("adjacent", "2026-12-08T21:00:00Z", "2026-12-08T22:00:00Z"),
  ];
  expect(reservationsOnDate(records, "2026-12-09").map((r) => r.id)).toEqual(["cross"]);
});
it("supports arrow/Page/Home keys, selected state and booking bounds", async () => {
  function Calendar() {
    const [value, set] = useState("2026-12-08");
    return (
      <RoomMonthCalendar
        value={value}
        onChange={set}
        today="2026-12-08"
        min="2026-12-08"
        max="2027-01-10"
      />
    );
  }
  render(<Calendar />);
  expect(
    (screen.getByRole("button", { name: "Monday, 7 December 2026" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  const date = screen.getByRole("button", { name: "Tuesday, 8 December 2026" });
  date.focus();
  fireEvent.keyDown(date, { key: "ArrowRight" });
  const next = screen.getByRole("button", { name: "Wednesday, 9 December 2026" });
  await waitFor(() => expect(document.activeElement).toBe(next));
  expect(next.getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(next, { key: "PageDown" });
  await screen.findByRole("heading", { name: "January 2027" });
  const january = screen.getByRole("button", { name: "Saturday, 9 January 2027" });
  fireEvent.keyDown(january, { key: "End" });
  expect(
    screen.getByRole("button", { name: "Sunday, 10 January 2027" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect((screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(
    screen.getByRole("button", { name: "Tuesday, 8 December 2026" }).getAttribute("aria-current"),
  ).toBe("date");
});
it.each(["normal-student", "advising-student", "advisor"])(
  "lists bookings across dates and requests one page at a time for %s",
  async (role) => {
    account.role = role;
    const records = [
      booking("0"),
      booking("1", "2026-12-10T08:00:00Z", "2026-12-10T09:00:00Z"),
      ...Array.from({ length: 9 }, (_, i) => booking(String(i + 2))),
    ];
    vi.spyOn(apiClient, "GET").mockImplementation(async (_path, args) => {
      const q = (args as { params: { query: { offset: number; limit: number } } }).params.query;
      expect(q).toEqual({ offset: q.offset, view: "all", limit: 10 });
      return {
        data: {
          items: records.slice(q.offset, q.offset + q.limit),
          total: records.length,
          limit: 10,
          offset: q.offset,
        },
        response: new Response(),
      } as never;
    });
    mount(<MyReservationsPage />, "/rooms/reservations");
    await screen.findByText("Meeting 0");
    expect(screen.getByText("Meeting 1")).toBeTruthy();
    expect(screen.getAllByText(/Wed, 9 Dec 2026/)).toHaveLength(9);
    expect(screen.getByText(/Thu, 10 Dec 2026/)).toBeTruthy();
    expect(screen.queryByText("Choose a reservation date")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Meeting 10");
    expect(screen.queryByText("Meeting 0")).toBeNull();
    expect(screen.getByRole("button", { name: "Refresh reservations" })).toBeTruthy();
    const navigation = within(screen.getByRole("navigation", { name: "Room booking" }));
    expect(navigation.getByRole("link", { name: "Reserve a room" }).getAttribute("href")).toBe(
      "/rooms",
    );
    expect(
      navigation.getByRole("link", { name: "My reservations" }).getAttribute("aria-current"),
    ).toBe("page");
  },
);
it("keeps failed reservation loads recoverable without showing a count", async () => {
  const get = vi
    .spyOn(apiClient, "GET")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      data: { items: [], total: 0, limit: 10, offset: 0 },
      response: new Response(),
    } as never);
  mount(<MyReservationsPage />);
  await screen.findByText("Could not load your reservations. Please try again.");
  expect(screen.queryByText("0 reservations")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No reservations match this status.");
  expect(get).toHaveBeenCalledTimes(2);
});
it("uses one date field for availability and links to personal reservations", async () => {
  const get = vi.spyOn(apiClient, "GET").mockImplementation(
    async (path) =>
      ({
        data:
          path === "/api/rooms/booking-policy"
            ? {
                incrementMinutes: 30,
                maxDurationMinutes: 120,
                advanceDays: 14,
                maxUpcomingBookings: 3,
              }
            : path === "/api/rooms/facilities"
              ? { options: [] }
              : { items: [], total: 0, limit: 10, offset: 0 },
        response: new Response(),
      }) as never,
  );
  mount(<ReserveRoomPage />);
  const date = await screen.findByLabelText("Date (Cairo)");
  fireEvent.change(date, { target: { value: "2026-12-09" } });
  expect((date as HTMLInputElement).value).toBe("2026-12-09");
  await screen.findByText(/No rooms match these filters/);
  expect(
    (get.mock.calls as unknown as Array<[string, unknown]>)
      .filter(([path]) => path === "/api/rooms/availability")
      .at(-1)?.[1],
  ).toMatchObject({
    params: { query: { date: "2026-12-09" } },
  });
  const navigation = within(screen.getByRole("navigation", { name: "Room booking" }));
  expect(navigation.getByRole("link", { name: "My reservations" }).getAttribute("href")).toBe(
    "/rooms/reservations",
  );
});
