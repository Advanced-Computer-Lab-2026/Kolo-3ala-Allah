// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import type { AvailableRoom, RoomReservation } from "../../shared/api/rooms";
import { ReserveRoomPage } from "./ReserveRoomPage";
import { MyReservationsPage } from "./MyReservationsPage";
import { workspaceNavigation } from "../../app/WorkspaceLayout";
import { notificationDestination } from "../../shared/ui/notification-destination";

const account = vi.hoisted(() => ({ role: "normal-student", isPending: false, isError: false }));
vi.mock("../accounts/session", () => ({
  useAccount: () => ({
    data: { role: account.role },
    isPending: account.isPending,
    isError: account.isError,
    refetch: vi.fn(),
  }),
}));
vi.mock("../../shared/ui/messages", () => ({
  notify: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
const policy = {
  incrementMinutes: 15,
  maxDurationMinutes: 90,
  advanceDays: 7,
  maxUpcomingBookings: 2,
};
const room: AvailableRoom = {
  id: "room-fiction",
  code: "Study 101",
  building: "Learning centre",
  capacity: 8,
  facilities: ["Whiteboard", "Projector"],
  intervals: [{ startsAt: "2026-12-09T08:00:00.000Z", endsAt: "2026-12-09T11:00:00.000Z" }],
};
const booking: RoomReservation = {
  id: "booking-fiction",
  roomId: room.id,
  roomCode: room.code,
  building: room.building,
  startsAt: "2026-12-09T08:00:00.000Z",
  endsAt: "2026-12-09T08:15:00.000Z",
  purpose: "Project discussion",
  attendance: 1,
  status: "confirmed",
  createdAt: "2026-12-08T06:00:00.000Z",
  cancelledAt: null,
  cancelledBy: null,
  cancellationReason: null,
  timezone: "Africa/Cairo",
};
let records: RoomReservation[], empty: boolean, failSearch: boolean;
const clients: QueryClient[] = [];
function calls(mock: { mock: { calls: unknown } }) {
  return mock.mock.calls as Array<[string, { body?: unknown; params?: unknown } | undefined]>;
}
beforeEach(() => {
  account.role = "normal-student";
  account.isPending = false;
  account.isError = false;
  records = [];
  empty = false;
  failSearch = false;
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-08T06:00:00Z"));
  vi.spyOn(apiClient, "GET").mockImplementation(async (path, options) => {
    if (path === "/api/rooms/facilities")
      return { data: { options: ["Whiteboard", "Projector"] }, response: new Response() } as never;
    if (path === "/api/rooms/booking-policy")
      return { data: policy, response: new Response() } as never;
    if (path === "/api/rooms/availability") {
      if (failSearch)
        return {
          error: { message: "Availability temporarily unavailable." },
          response: new Response(null, { status: 503 }),
        } as never;
      return {
        data: {
          date: "2026-12-09",
          timezone: "Africa/Cairo",
          durationMinutes: 15,
          items: empty ? [] : [room],
          total: empty ? 0 : 1,
          limit: 10,
          offset: 0,
        },
        response: new Response(),
      } as never;
    }
    const filters = (options as { params?: { query?: { view?: string; offset?: number } } })?.params
      ?.query;
    const view = filters?.view,
      offset = filters?.offset ?? 0;
    const items = records.filter(
      (record) =>
        view === "all" ||
        (view === "history" ? record.status !== "confirmed" : record.status === "confirmed"),
    );
    return {
      data: { items: items.slice(offset, offset + 10), total: items.length, limit: 10, offset },
      response: new Response(),
    } as never;
  });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  vi.restoreAllMocks();
});
function mount(path = "/rooms") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 60_000 }, mutations: { retry: false } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/rooms" element={<ReserveRoomPage />} />
          <Route path="/rooms/reservations" element={<MyReservationsPage />} />
          <Route path="/" element={<h1>Home destination</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}
async function chooseBookingDay() {
  fireEvent.click(await screen.findByRole("button", { name: /^Wednesday, 9 December 2026/ }));
}
async function search() {
  await screen.findByLabelText("Date (Cairo)");
  fireEvent.change(screen.getByLabelText("Date (Cairo)"), { target: { value: "2026-12-09" } });
  await screen.findByRole("heading", { name: "Available rooms" });
}
async function choose() {
  await search();
  await screen.findByLabelText("Start time for Study 101 (Cairo)");
  fireEvent.change(screen.getByLabelText("Start time for Study 101 (Cairo)"), {
    target: { value: booking.startsAt },
  });
  fireEvent.click(screen.getByRole("button", { name: "Reserve Study 101" }));
  await screen.findByRole("dialog");
  fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: booking.purpose } });
}
describe("student reservation workflow", () => {
  it("loads availability on entry, keeps input focus and pauses requests for invalid selections", async () => {
    mount();
    await screen.findByRole("heading", { name: room.code });
    expect(screen.queryByRole("button", { name: "Find available rooms" })).toBeNull();
    const attendance = screen.getByLabelText("Number of people");
    attendance.focus();
    const before = calls(vi.mocked(apiClient.GET)).filter(
      ([path]) => path === "/api/rooms/availability",
    ).length;
    fireEvent.change(attendance, { target: { value: "" } });
    await screen.findByText("Enter a whole number of people between 1 and 10,000.");
    expect(
      calls(vi.mocked(apiClient.GET)).filter(([path]) => path === "/api/rooms/availability"),
    ).toHaveLength(before);
    expect(document.activeElement).toBe(attendance);
    fireEvent.change(attendance, { target: { value: "4" } });
    await waitFor(() =>
      expect(
        calls(vi.mocked(apiClient.GET)).some(
          ([path, options]) =>
            path === "/api/rooms/availability" &&
            JSON.stringify(options).includes('"attendance":4'),
        ),
      ).toBe(true),
    );
    expect(document.activeElement).toBe(attendance);
  });
  it("waits for booking rules and recovers from a policy error before enabling search", async () => {
    let resolve!: (value: never) => void;
    vi.mocked(apiClient.GET).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    mount();
    expect(screen.getByText("Loading booking rules…")).toBeTruthy();
    expect(screen.queryByLabelText("Date (Cairo)")).toBeNull();
    await act(async () =>
      resolve({
        error: { message: "Booking rules temporarily unavailable." },
        response: new Response(null, { status: 503 }),
      } as never),
    );
    await screen.findByText("Booking rules temporarily unavailable.");
    expect(screen.queryByLabelText("Date (Cairo)")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByLabelText("Date (Cairo)");
  });
  it("paginates own reservations and resets the offset when switching views", async () => {
    records = Array.from({ length: 12 }, (_, index) => ({
      ...booking,
      id: `fiction-booking-${index}`,
      roomCode: `Study ${index + 1}`,
    }));
    mount("/rooms/reservations");
    await chooseBookingDay();
    await screen.findByRole("heading", { name: "Study 1" });
    expect(screen.queryByRole("heading", { name: "Study 11" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: "Study 11" });
    expect(screen.queryByRole("heading", { name: "Study 1" })).toBeNull();
    expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    await screen.findByText("No reservations in this view on this day.", { exact: false });
    expect(calls(vi.mocked(apiClient.GET)).at(-1)?.[1]).toMatchObject({
      params: {
        query: {
          view: "history",
          dateFrom: "2026-12-01",
          dateTo: "2026-12-31",
          offset: 0,
          limit: 100,
        },
      },
    });
  });
  it.each(["normal-student", "advising-student", "advisor"])(
    "lets %s search configured limits and confirms only after submission",
    async (role) => {
      account.role = role;
      const post = vi.spyOn(apiClient, "POST").mockImplementation(async () => {
        records = [booking];
        return { data: booking, response: new Response(null, { status: 201 }) } as never;
      });
      const client = mount();
      client.setQueryData(["notifications"], []);
      client.setQueryData(["notification-unread-count"], 0);
      await screen.findByText(/Book up to 1 hour 30 minutes/);
      expect(screen.getByLabelText("Date (Cairo)").getAttribute("max")).toBe("2026-12-15");
      expect(within(screen.getByLabelText("Duration")).getAllByRole("option")).toHaveLength(6);
      await choose();
      expect(post).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Confirm reservation" }));
      await screen.findByText("Room Study 101 reserved");
      expect(post).toHaveBeenCalledOnce();
      expect(calls(post)[0]![1]?.body).toMatchObject({
        roomId: room.id,
        purpose: booking.purpose,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        attendance: 1,
        requestKey: expect.stringMatching(/^[a-f\d-]{36}$/),
      });
      expect(client.getQueryState(["notifications"])?.isInvalidated).toBe(true);
      expect(client.getQueryState(["notification-unread-count"])?.isInvalidated).toBe(true);
      fireEvent.click(screen.getByRole("link", { name: "View My reservations" }));
      await screen.findByText("Project discussion");
      expect(screen.getByRole("heading", { name: "Wednesday, 9 December 2026" })).toBeTruthy();
      expect(screen.getByText("Confirmed")).toBeTruthy();
    },
  );
  it("automatically updates attendance, facilities and duration without a search button", async () => {
    mount();
    await screen.findByLabelText("Number of people");
    fireEvent.change(screen.getByLabelText("Number of people"), { target: { value: "6" } });
    fireEvent.click(await screen.findByLabelText(/Required facilities/));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Whiteboard" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Projector" }));
    await search();
    await screen.findByRole("heading", { name: room.code });
    expect(
      calls(vi.mocked(apiClient.GET)).some(
        ([path, options]) =>
          path === "/api/rooms/availability" &&
          JSON.stringify(options).includes('"attendance":6') &&
          JSON.stringify(options).includes('"facilities":["Whiteboard","Projector"]'),
      ),
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Start time for Study 101 (Cairo)"), {
      target: { value: booking.startsAt },
    });
    fireEvent.change(screen.getByLabelText("Duration"), { target: { value: "60" } });
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() =>
      expect(
        calls(vi.mocked(apiClient.GET)).some(
          ([path, options]) =>
            path === "/api/rooms/availability" &&
            JSON.stringify(options).includes('"durationMinutes":60'),
        ),
      ).toBe(true),
    );
    expect(screen.queryByRole("button", { name: "Find available rooms" })).toBeNull();
    expect(screen.queryByText("Apply the updated filters to see availability.")).toBeNull();
    await screen.findByRole("heading", { name: room.code });
    expect(
      (screen.getByLabelText("Start time for Study 101 (Cairo)") as HTMLSelectElement).value,
    ).toBe("");
  });
  it("recovers from search failures and provides an honest empty result", async () => {
    failSearch = true;
    mount();
    await search();
    await screen.findByText("Availability temporarily unavailable.");
    failSearch = false;
    empty = true;
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    await screen.findByText(/No rooms match these filters/);
  });
  it("blocks rapid duplicate submits and retries ambiguous results with the same request key", async () => {
    let reject!: (error: Error) => void;
    const post = vi
      .spyOn(apiClient, "POST")
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, fail) => {
            reject = fail;
          }),
      )
      .mockResolvedValue({ data: booking, response: new Response() } as never);
    mount();
    await choose();
    const confirm = screen.getByRole("button", { name: "Confirm reservation" });
    confirm.focus();
    fireEvent.submit(confirm.closest("form")!);
    fireEvent.submit(confirm.closest("form")!);
    await waitFor(() => expect(post).toHaveBeenCalledOnce());
    expect(document.activeElement).toBe(confirm);
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    expect((screen.getByLabelText("Purpose") as HTMLTextAreaElement).disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    await act(async () => {
      reject(new TypeError("Network response lost"));
    });
    await screen.findByText(/Retrying keeps the same request/);
    expect((screen.getByLabelText("Purpose") as HTMLTextAreaElement).readOnly).toBe(true);
    const firstBody = calls(post)[0]![1]?.body;
    fireEvent.click(screen.getByRole("button", { name: "Retry reservation" }));
    await screen.findByText("Room Study 101 reserved");
    expect(calls(post)[1]![1]?.body).toEqual(firstBody);
  });
  it("refreshes stale availability and preserves purpose while the student chooses another time", async () => {
    vi.spyOn(apiClient, "POST").mockResolvedValue({
      error: { message: "This room is no longer available. Choose another time." },
      response: new Response(null, { status: 409 }),
    } as never);
    mount();
    await choose();
    const before = calls(vi.mocked(apiClient.GET)).filter(
      ([path]) => path === "/api/rooms/availability",
    ).length;
    fireEvent.click(screen.getByRole("button", { name: "Confirm reservation" }));
    await screen.findByText("This room is no longer available. Choose another time.");
    expect(document.activeElement).toBe(screen.getByRole("alert"));
    expect(
      (screen.getByRole("button", { name: "Confirm reservation" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    await waitFor(() =>
      expect(
        calls(vi.mocked(apiClient.GET)).filter(([path]) => path === "/api/rooms/availability")
          .length,
      ).toBeGreaterThan(before),
    );
    fireEvent.click(screen.getByRole("button", { name: "Choose another time" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.change(screen.getByLabelText("Start time for Study 101 (Cairo)"), {
      target: { value: "2026-12-09T08:15:00.000Z" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reserve Study 101" }));
    expect((screen.getByLabelText("Purpose") as HTMLTextAreaElement).value).toBe(booking.purpose);
  });
  it("cancels only the selected booking after explicit confirmation and retains its history", async () => {
    const second = { ...booking, id: "booking-other", roomCode: "Study 102" };
    records = [booking, second];
    const post = vi.spyOn(apiClient, "POST").mockImplementation(async (_path, options) => {
      const id = (options as { params: { path: { reservationId: string } } }).params.path
        .reservationId;
      const cancelled = {
        ...booking,
        id,
        status: "cancelled" as const,
        cancellationReason: "Meeting moved",
      };
      records = records.map((record) => (record.id === id ? cancelled : record));
      return { data: cancelled, response: new Response() } as never;
    });
    mount("/rooms/reservations");
    await chooseBookingDay();
    fireEvent.click(
      await screen.findByRole("button", { name: /Cancel reservation for Study 101/ }),
    );
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Reason (optional)"), {
      target: { value: "Meeting moved" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel reservation" }),
    );
    await screen.findByText(/Reservation for Study 101 cancelled/);
    expect(calls(post)[0]![1]).toMatchObject({
      params: { path: { reservationId: booking.id } },
      body: { reason: "Meeting moved" },
    });
    expect(screen.getByRole("heading", { name: "Study 102" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    await screen.findByText("Cancellation reason: Meeting moved");
    expect(screen.getByText("Cancelled")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Cancel reservation for/ })).toBeNull();
  });
  it("does not report a failed cancellation as successful and permits a safe retry", async () => {
    records = [booking];
    const post = vi
      .spyOn(apiClient, "POST")
      .mockRejectedValueOnce(new TypeError("Network lost"))
      .mockResolvedValue({
        data: { ...booking, status: "cancelled" },
        response: new Response(),
      } as never);
    mount("/rooms/reservations");
    await chooseBookingDay();
    fireEvent.click(
      await screen.findByRole("button", { name: /Cancel reservation for Study 101/ }),
    );
    fireEvent.change(screen.getByLabelText("Reason (optional)"), { target: { value: "Moved" } });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel reservation" }),
    );
    await screen.findByText(/We couldn’t confirm the cancellation/);
    expect(screen.queryByText(/Reservation for Study 101 cancelled/)).toBeNull();
    expect((screen.getByLabelText("Reason (optional)") as HTMLTextAreaElement).readOnly).toBe(true);
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel reservation" }),
    );
    await screen.findByText(/Reservation for Study 101 cancelled/);
    expect(calls(post)[1]![1]?.body).toEqual(calls(post)[0]![1]?.body);
  });
  it("does not offer cancellation for started, completed or cancelled records", async () => {
    records = [
      {
        ...booking,
        id: "in-progress",
        startsAt: "2026-12-08T05:45:00Z",
        endsAt: "2026-12-08T06:15:00Z",
      },
      {
        ...booking,
        id: "done",
        startsAt: "2026-12-07T08:00:00Z",
        endsAt: "2026-12-07T09:00:00Z",
        status: "completed",
      },
      { ...booking, id: "cancelled", status: "cancelled" },
    ];
    mount("/rooms/reservations");
    await screen.findByText("In progress");
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Monday, 7 December 2026/ }));
    await screen.findByText("Completed");
    await chooseBookingDay();
    expect(await screen.findByText("Cancelled")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Cancel reservation for/ })).toBeNull();
  });
  it.each(["coordinator", "administrator"])(
    "keeps student room pages and navigation unavailable to %s",
    async (role) => {
      account.role = role;
      mount();
      await screen.findByText("Home destination");
      expect(calls(vi.mocked(apiClient.GET)).some(([path]) => path.startsWith("/api/rooms"))).toBe(
        false,
      );
      expect(workspaceNavigation(role).some((item) => item.to.startsWith("/rooms"))).toBe(false);
    },
  );
  it.each(["normal-student", "advising-student", "advisor"])(
    "offers one room booking sidebar entry and links to personal reservations for %s",
    (role) => {
      account.role = role;
      mount();
      expect(
        workspaceNavigation(role)
          .filter((item) => item.to.startsWith("/rooms"))
          .map((item) => item.to),
      ).toEqual(["/rooms"]);
      const navigation = within(screen.getByRole("navigation", { name: "Room booking" }));
      expect(navigation.getByRole("link", { name: "My reservations" }).getAttribute("href")).toBe(
        "/rooms/reservations",
      );
    },
  );
  it("links queued booking notices without changing staff or unrelated notification destinations", () => {
    expect(
      notificationDestination({
        actionUrl: null,
        source: { area: "rooms", entityId: booking.id },
        type: "rooms.reservation-created",
      }),
    ).toBe("/rooms/reservations");
    expect(
      notificationDestination({
        actionUrl: null,
        source: { area: "rooms", entityId: booking.id },
        type: "rooms.reservation-cancelled",
      }),
    ).toBe("/rooms/reservations");
    expect(notificationDestination({ actionUrl: "/existing", source: null, type: "other" })).toBe(
      "/existing",
    );
    expect(notificationDestination({ actionUrl: null, source: null, type: "other" })).toBeNull();
  });
});
