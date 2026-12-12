// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { workspaceNavigation } from "../../app/WorkspaceLayout";
import { apiClient } from "../../shared/api/client";
import type { AdvisorEvent } from "../../shared/api/events";
import type { HallRequest } from "../../shared/api/halls";
import {
  HallRequestsPage,
  RequestHallPage,
  StaffHallRequestsPage,
} from "../rooms/HallRequestsPage";
import { RoomNavigation } from "../rooms/components/RoomNavigation";

const account = vi.hoisted(() => ({ id: "advisor-1", role: "advisor", clubHead: false }));
vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: account, isPending: false, isError: false }),
}));
vi.mock("../../shared/api/client", () => ({
  apiClient: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn() },
}));

const id = "a31000000000000000000001";
const request: HallRequest = {
  id: "a31000000000000000000002",
  eventId: id,
  eventTitle: "Research workshop",
  roomId: "a31000000000000000000003",
  roomCode: "H1",
  organizerId: account.id,
  organizerName: "Fictional Advisor",
  startsAt: "2090-01-01T08:00:00.000Z",
  endsAt: "2090-01-01T08:30:00.000Z",
  purpose: "Research workshop",
  attendance: 12,
  status: "pending",
  revision: 1,
  createdAt: "2090-01-01T06:00:00.000Z",
  decidedAt: null,
  decidedBy: null,
  reason: null,
  reservationId: null,
  timezone: "Africa/Cairo",
};

let client: QueryClient;
let event: AdvisorEvent;
let items: AdvisorEvent[];
function ok(data: unknown, status = 200) {
  return { data, response: new Response(null, { status }) } as never;
}
function failure(message: string, status: number) {
  return { error: { message }, response: new Response(null, { status }) } as never;
}
function submittedBody(call: number) {
  const options = vi.mocked(apiClient.POST).mock.calls[call]?.[1] as { body?: unknown } | undefined;
  return options?.body;
}
function mount(path = "/rooms?events=all") {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<h1>Home</h1>} />
          <Route path="/rooms" element={<RoomNavigation />} />
          <Route path="/rooms/reservations" element={<RoomNavigation />} />
          <Route path="/rooms/hall-requests" element={<HallRequestsPage />} />
          <Route path="/rooms/halls" element={<RequestHallPage />} />
          <Route path="/room-management/hall-requests" element={<StaffHallRequestsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  account.role = "advisor";
  account.clubHead = false;
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(request.createdAt));
  event = {
    id,
    title: "Research workshop",
    description: "",
    ownerUserId: account.id,
    createdAt: request.createdAt,
    updatedAt: request.createdAt,
    booking: {
      status: "not-requested",
      request: null,
      reservation: null,
      timezone: "Africa/Cairo",
      actions: { canRequestHall: true, canWithdrawRequest: false, canCancelReservation: false },
    },
  };
  items = [event];
  vi.mocked(apiClient.GET).mockImplementation(async (path) => {
    switch (String(path)) {
      case "/api/events":
        return ok({ items });
      case "/api/events/{eventId}":
        return ok(event);
      case "/api/rooms/booking-policy":
        return ok({
          incrementMinutes: 30,
          maxDurationMinutes: 120,
          advanceDays: 14,
          maxUpcomingBookings: 3,
        });
      case "/api/rooms/facilities":
        return ok({ options: [] });
      case "/api/rooms/hall-requests/availability":
        return ok({
          items: [
            {
              id: request.roomId,
              code: request.roomCode,
              capacity: 20,
              facilities: [],
              intervals: [{ startsAt: request.startsAt, endsAt: request.endsAt }],
            },
          ],
          total: 1,
        });
      case "/api/rooms/hall-requests":
        return ok({ items: [request], total: 1 });
      default:
        throw new Error(`Unexpected GET: ${path}`);
    }
  });
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it.each(["coordinator", "administrator", "normal-student", "advising-student"])(
  "gates event navigation and direct routes for %s",
  (role) => {
    expect(workspaceNavigation("advisor").some(({ to }) => to === "/rooms")).toBe(true);
    expect(workspaceNavigation(role, true).some(({ to }) => to === "/events")).toBe(false);
    account.role = role;
    mount(`/rooms?events=${id}`);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Events" })).toBeNull();
    expect(apiClient.GET).not.toHaveBeenCalled();
  },
);

it("loads the event list, recovers from failure and renders an empty result", async () => {
  items = [];
  vi.mocked(apiClient.GET).mockResolvedValueOnce(failure("Unavailable", 500));
  mount("/rooms/reservations");
  expect(
    within(screen.getByRole("navigation", { name: "Room booking" })).queryByText("Events"),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Events" }));
  expect(screen.getByRole("dialog", { name: "Events" }).getAttribute("data-placement")).toBe(
    "drawer",
  );
  expect(screen.getByRole("status").textContent).toContain("Loading your events");
  expect((await screen.findByRole("alert")).textContent).toContain("Could not load your events");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText(/haven’t created any events/);
  fireEvent.click(screen.getByRole("button", { name: "Close events" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("validates, retains a failed create draft, then creates and edits the event", async () => {
  items = [];
  vi.mocked(apiClient.POST)
    .mockResolvedValueOnce(failure("Try saving again", 500))
    .mockImplementationOnce(async () => {
      items = [event];
      return ok(event, 201);
    });
  vi.mocked(apiClient.PATCH).mockImplementationOnce(async () => {
    event = { ...event, title: "Updated workshop", description: "Agenda" };
    return ok(event);
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Create event" }));
  const dialog = within(screen.getByRole("dialog", { name: "Create event" }));
  const title = dialog.getByLabelText("Title") as HTMLInputElement;
  const description = dialog.getByLabelText("Description (optional)") as HTMLTextAreaElement;
  const submit = () => fireEvent.click(dialog.getByRole("button", { name: "Create event" }));
  fireEvent.change(title, { target: { value: "   " } });
  submit();
  await dialog.findByText("Enter an event title.");
  expect(apiClient.POST).not.toHaveBeenCalled();
  fireEvent.change(title, { target: { value: " Research workshop " } });
  fireEvent.change(description, { target: { value: " Agenda " } });
  submit();
  await dialog.findByText("Try saving again");
  expect(title.value).toBe(" Research workshop ");
  expect(description.value).toBe(" Agenda ");
  submit();
  expect(await screen.findByRole("heading", { name: "Research workshop" })).toBeTruthy();
  expect(apiClient.POST).toHaveBeenLastCalledWith("/api/events", {
    body: { title: "Research workshop", description: "Agenda" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Edit event" }));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated workshop" } });
  fireEvent.change(screen.getByLabelText("Description (optional)"), {
    target: { value: "Agenda" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await screen.findByRole("heading", { name: "Updated workshop" });
  expect(apiClient.PATCH).toHaveBeenCalledWith("/api/events/{eventId}", {
    params: { path: { eventId: id } },
    body: { title: "Updated workshop", description: "Agenda" },
  });
});

it("opens the shared picker for the selected event and retries with the same event ID and key", async () => {
  vi.mocked(apiClient.POST)
    .mockResolvedValueOnce(failure("Try again", 503))
    .mockImplementationOnce(async () => {
      event.booking = {
        ...event.booking,
        status: "pending",
        request,
        actions: {
          canRequestHall: false,
          canWithdrawRequest: true,
          canCancelReservation: false,
        },
      };
      return ok(request, 201);
    });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Research workshop" }));
  fireEvent.click(await screen.findByRole("link", { name: "Request hall" }));
  expect(await screen.findByRole("heading", { name: "Request a hall" })).toBeTruthy();
  const start = await screen.findByLabelText("Start time for H1");
  fireEvent.change(start, { target: { value: request.startsAt } });
  fireEvent.click(screen.getByRole("button", { name: "Request H1" }));
  fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: request.purpose } });
  fireEvent.click(screen.getByRole("button", { name: "Submit hall request" }));
  const attach = screen.getByLabelText("Attach an event (optional)") as HTMLSelectElement;
  expect(attach.value).toBe(id);
  const retry = await screen.findByRole("button", { name: "Retry hall request" });
  expect(attach.disabled).toBe(true);
  expect((screen.getByLabelText("Purpose") as HTMLTextAreaElement).value).toBe(request.purpose);
  fireEvent.click(retry);
  fireEvent.click(await screen.findByRole("link", { name: "View event" }));
  await screen.findByText("Pending staff approval");
  expect(apiClient.POST).toHaveBeenCalledTimes(2);
  const [first] = vi.mocked(apiClient.POST).mock.calls;
  expect(submittedBody(0)).toEqual(submittedBody(1));
  expect(first?.[0]).toBe("/api/rooms/hall-requests");
  expect(first?.[1]).toEqual(
    expect.objectContaining({
      body: expect.objectContaining({
        eventId: id,
        startsAt: request.startsAt,
        endsAt: request.endsAt,
        roomId: request.roomId,
        purpose: request.purpose,
        requestKey: expect.any(String),
      }),
    }),
  );
  expect(screen.queryByText("Confirmed")).toBeNull();
});

it("leaves the hall workflow available when a linked event is unavailable", async () => {
  items = [];
  mount(`/rooms/halls?eventId=${id}`);
  await openHallRequest();
  await screen.findByText(/That event is unavailable/);
  const submit = screen.getByRole("button", { name: "Submit hall request" }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Attach an event (optional)"), { target: { value: "" } });
  expect(submit.disabled).toBe(false);
});

async function openHallRequest() {
  fireEvent.change(await screen.findByLabelText("Start time for H1"), {
    target: { value: request.startsAt },
  });
  fireEvent.click(screen.getByRole("button", { name: "Request H1" }));
  fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: request.purpose } });
}

it("attaches only eligible events from the regular hall form", async () => {
  items = [
    event,
    {
      ...event,
      id: "a31000000000000000000005",
      title: "Busy workshop",
      booking: {
        ...event.booking,
        status: "confirmed",
        actions: { ...event.booking.actions, canRequestHall: false },
      },
    },
  ];
  vi.mocked(apiClient.POST).mockResolvedValueOnce(ok(request, 201));
  mount("/rooms/halls");
  await openHallRequest();
  expect(screen.getByRole("button", { name: "Events" })).toBeTruthy();
  await screen.findByRole("option", { name: "Research workshop" });
  expect(screen.queryByRole("option", { name: "Busy workshop" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Attach an event (optional)"), { target: { value: id } });
  fireEvent.click(screen.getByRole("button", { name: "Submit hall request" }));
  await screen.findByText(/request submitted for staff approval/);
  expect(submittedBody(0)).toHaveProperty("eventId", id);
});

it("opens the attached event from the owner's hall history without leaving the request", async () => {
  mount(`/rooms/hall-requests?request=${request.id}`);
  const link = await screen.findByRole("link", { name: "Research workshop" });
  expect(link.getAttribute("href")).toContain(`request=${request.id}`);
  fireEvent.click(link);
  await screen.findByRole("dialog", { name: "Research workshop" });
  expect(screen.getByRole("heading", { name: "My hall requests" })).toBeTruthy();
});

it.each([
  ["rejected", "Request rejected"],
  ["withdrawn", "Request withdrawn"],
  ["cancelled", "Reservation cancelled"],
  ["expired", "Request expired"],
  ["completed", "Reservation completed"],
] as const)("renders %s and honors the rebooking flag", async (status, label) => {
  event.booking.status = status;
  event.booking.request = { ...request, reason: "Fictional reason" };
  mount(`/rooms?events=${id}`);
  await screen.findByText(label);
  expect(screen.getByText(/Fictional reason/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Request hall" }).getAttribute("href")).toContain(id);
  expect(screen.queryByRole("button", { name: "Withdraw request" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Cancel reservation" })).toBeNull();
});

it("withdraws using the request revision and refreshes the event for rebooking", async () => {
  event.booking = {
    ...event.booking,
    status: "pending",
    request,
    actions: {
      canRequestHall: false,
      canWithdrawRequest: true,
      canCancelReservation: false,
    },
  };
  vi.mocked(apiClient.POST).mockImplementationOnce(async () => {
    event.booking = {
      ...event.booking,
      status: "withdrawn",
      request: { ...request, status: "withdrawn" },
      actions: { canRequestHall: true, canWithdrawRequest: false, canCancelReservation: false },
    };
    return ok(event.booking.request);
  });
  mount(`/rooms?events=${id}`);
  fireEvent.click(await screen.findByRole("button", { name: "Withdraw request" }));
  fireEvent.click(
    within(screen.getByRole("dialog", { name: /Withdraw H1 request/ })).getByRole("button", {
      name: "Withdraw request",
    }),
  );
  await screen.findByText("Request withdrawn");
  await screen.findByRole("link", { name: "Request hall" });
  expect(apiClient.POST).toHaveBeenCalledWith(
    "/api/rooms/hall-requests/{requestId}/withdraw",
    expect.objectContaining({
      params: { path: { requestId: request.id } },
      body: { revision: request.revision },
    }),
  );
});

it("shows the event title and organizer to staff with the standard decisions", async () => {
  account.role = "coordinator";
  mount("/room-management/hall-requests");
  await screen.findByText("Event: Research workshop");
  expect(screen.getByText("Fictional Advisor")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Approve H1" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reject H1" })).toBeTruthy();
  await waitFor(() => expect(apiClient.GET).toHaveBeenCalledTimes(1));
});

it("shows a confirmed reservation and refreshes the event after cancellation", async () => {
  const reservation = {
    id: "a31000000000000000000004",
    roomId: request.roomId,
    roomCode: request.roomCode,
    building: "Main",
    startsAt: request.startsAt,
    endsAt: request.endsAt,
    purpose: request.purpose,
    attendance: request.attendance,
    status: "confirmed",
    createdAt: request.createdAt,
    cancelledAt: null,
    cancelledBy: null,
    cancellationReason: null,
    timezone: "Africa/Cairo",
  } as const;
  event.booking = {
    ...event.booking,
    status: "confirmed",
    reservation,
    actions: { canRequestHall: false, canWithdrawRequest: false, canCancelReservation: true },
  };
  vi.mocked(apiClient.POST).mockImplementationOnce(async () => {
    event.booking = {
      ...event.booking,
      status: "cancelled",
      reservation: { ...reservation, status: "cancelled", cancellationReason: "Rescheduling" },
      actions: { canRequestHall: true, canWithdrawRequest: false, canCancelReservation: false },
    };
    return ok(event.booking.reservation);
  });
  mount(`/rooms?events=${id}`);
  await screen.findByText("Confirmed");
  expect(screen.getByText(/Building Main/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "View reservation" }).getAttribute("href")).toBe(
    `/rooms/reservations?reservation=${reservation.id}`,
  );
  expect(screen.queryByRole("link", { name: "Request hall" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cancel reservation" }));
  const dialog = within(screen.getByRole("dialog", { name: /Cancel/ }));
  fireEvent.change(dialog.getByLabelText("Reason (optional)"), {
    target: { value: "Rescheduling" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Cancel reservation" }));
  await screen.findByText("Reservation cancelled");
  expect(screen.getByText(/Rescheduling/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Request hall" })).toBeTruthy();
  expect(apiClient.POST).toHaveBeenCalledWith(
    "/api/rooms/reservations/{reservationId}/cancel",
    expect.objectContaining({ body: { reason: "Rescheduling" } }),
  );
});

it.each(["advisor", "normal-student"])(
  "submits standalone hall requests for %s without an event ID",
  async (role) => {
    account.role = role;
    account.clubHead = role === "normal-student";
    vi.mocked(apiClient.POST).mockResolvedValueOnce(ok({ ...request, eventId: undefined }, 201));
    mount("/rooms/halls");
    fireEvent.change(await screen.findByLabelText("Start time for H1"), {
      target: { value: request.startsAt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Request H1" }));
    fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: request.purpose } });
    fireEvent.click(screen.getByRole("button", { name: "Submit hall request" }));
    await screen.findByText(/request submitted for staff approval/);
    expect(submittedBody(0)).not.toHaveProperty("eventId");
    if (role === "normal-student") {
      expect(apiClient.GET).not.toHaveBeenCalledWith("/api/events", expect.anything());
    }
  },
);
