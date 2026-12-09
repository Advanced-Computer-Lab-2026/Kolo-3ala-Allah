// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import type {
  StaffRoom,
  StaffReservation,
  RoomBlock,
  StaffRoomPolicy,
} from "../../shared/api/staff-rooms";
import { RoomManagementPage } from "./RoomManagementPage";
import { RoomPolicyPage } from "./RoomPolicyPage";
import { RoomClosuresPage } from "./RoomClosuresPage";
import { StaffReservationsPage } from "./StaffReservationsPage";
import {
  fictionalRoom,
  fictionalReservation,
  fictionalBlock,
  fictionalPolicy,
} from "./staff-room-fixtures";
import { workspaceNavigation } from "../../app/WorkspaceLayout";
import { searchEntries } from "../../app/search/feature-index";

const account = vi.hoisted(() => ({ role: "coordinator" }));
vi.mock("../accounts/session", () => ({
  useAccount: () => ({
    data: { role: account.role },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("../../shared/ui/messages", () => ({
  notify: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
let rooms: StaffRoom[],
  reservations: StaffReservation[],
  blocks: RoomBlock[],
  policy: StaffRoomPolicy;
let blockEdit: boolean, failList: boolean;
const clients: QueryClient[] = [];
function calls(mock: { mock: { calls: unknown } }) {
  return mock.mock.calls as Array<
    [
      string,
      (
        | {
            body?: Record<string, unknown>;
            params?: { query?: Record<string, unknown>; path?: Record<string, string> };
          }
        | undefined
      ),
    ]
  >;
}
const response = (data: unknown, status = 200) =>
  ({ data, response: new Response(null, { status }) }) as never;
const conflict = () =>
  ({
    error: {
      message: "Cancel affected reservations explicitly before retrying.",
      conflicts: [
        {
          reservationId: fictionalReservation.id,
          roomId: fictionalRoom.id,
          roomCode: fictionalRoom.code,
          startsAt: fictionalReservation.startsAt,
          endsAt: fictionalReservation.endsAt,
        },
      ],
    },
    response: new Response(null, { status: 409 }),
  }) as never;
beforeEach(() => {
  account.role = "coordinator";
  rooms = structuredClone([fictionalRoom]);
  reservations = structuredClone([fictionalReservation]);
  blocks = [];
  policy = { ...fictionalPolicy };
  blockEdit = false;
  failList = false;
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-08T06:00:00Z"));
  vi.spyOn(apiClient, "GET").mockImplementation(async (path, options) => {
    if (path === "/api/rooms/facilities")
      return { data: { options: ["Whiteboard", "Projector"] }, response: new Response() } as never;
    const args = options as {
        params?: { query?: Record<string, unknown>; path?: { roomId: string } };
      },
      query = args?.params?.query ?? {},
      offset = Number(query.offset ?? 0),
      limit = Number(query.limit ?? 10);
    if (path === "/api/rooms") {
      if (failList)
        return {
          error: { message: "Catalogue unavailable" },
          response: new Response(null, { status: 503 }),
        } as never;
      const items = rooms.filter(
        (room) => query.status === "all" || room.active === (query.status !== "archived"),
      );
      return response({
        items: items.slice(offset, offset + limit),
        total: items.length,
        limit,
        offset,
      });
    }
    if (path === "/api/rooms/{roomId}")
      return response(rooms.find((room) => room.id === args.params?.path?.roomId) ?? fictionalRoom);
    if (path === "/api/rooms/{roomId}/weekly-availability")
      return response({
        timezone: "Africa/Cairo",
        window: { startTime: "08:00", endTime: "18:00" },
        intervals: [{ day: 3, startTime: "12:00", endTime: "18:00" }],
      });
    if (path === "/api/rooms/discovery")
      return response({
        items: [{ label: "Discovered A", aliases: ["Discovered A", "discovered a"] }],
        total: 1,
        limit: 10,
        offset: 0,
      });
    if (path === "/api/rooms/policy") return response(policy);
    if (path === "/api/rooms/staff/reservations") {
      const items = reservations.filter(
        (record) =>
          (!query.reservationId || record.id === query.reservationId) &&
          (!query.roomId || record.roomId === query.roomId) &&
          (query.status === "all" ||
            (query.status === "cancelled"
              ? record.status === "cancelled"
              : record.status === "confirmed")),
      );
      return response({
        items: items.slice(offset, offset + limit),
        total: items.length,
        limit,
        offset,
      });
    }
    const items = blocks.filter(
      (block) =>
        (!query.roomId || block.roomId === query.roomId) &&
        (query.view === "all" || (query.view === "history" ? !block.active : block.active)),
    );
    return response({
      items: items.slice(offset, offset + limit),
      total: items.length,
      limit,
      offset,
    });
  });
  vi.spyOn(apiClient, "POST").mockImplementation(async (path, options) => {
    const body = (options as { body: Record<string, unknown> }).body;
    if (path === "/api/rooms") {
      const created = {
        ...fictionalRoom,
        ...body,
        bookable: false,
        reviewedAt: null,
        reviewedBy: null,
      } as StaffRoom;
      rooms.push(created);
      return response(created, 201);
    }
    if (path === "/api/rooms/{roomId}/review") {
      rooms = rooms.map((room) => ({ ...room, bookable: true, revision: room.revision + 1 }));
      return response(rooms[0]);
    }
    if (path === "/api/rooms/staff/reservations/{reservationId}/cancel") {
      const id = (options as { params: { path: { reservationId: string } } }).params.path
        .reservationId;
      reservations = reservations.map((record) =>
        record.id === id
          ? {
              ...record,
              status: "cancelled",
              cancellationReason: String(body.reason),
              cancelledByName: "Fictional Coordinator",
            }
          : record,
      );
      return response(reservations.find((record) => record.id === id));
    }
    if (path === "/api/rooms/staff/blocks") {
      if (
        blockEdit &&
        reservations.some(
          (record) => record.status === "confirmed" && Date.parse(record.startsAt) <= Date.now(),
        )
      )
        return conflict();
      const affected = reservations.filter(
        (record) =>
          record.status === "confirmed" &&
          Date.parse(record.startsAt) < Date.parse(String(body.endsAt)) &&
          Date.parse(record.endsAt) > Date.parse(String(body.startsAt)),
      );
      reservations = reservations.map((record) =>
        affected.includes(record)
          ? { ...record, status: "cancelled", cancellationReason: String(body.reason) }
          : record,
      );
      const created = {
        ...fictionalBlock,
        ...body,
        cancelledReservationCount: affected.length,
      } as RoomBlock;
      blocks.push(created);
      return response(created, 201);
    }
    blocks = blocks.map((block) => ({
      ...block,
      active: false,
      status: "removed",
      removalReason: String(body.reason),
      removedByName: "Fictional Coordinator",
    }));
    return response(blocks[0]);
  });
  vi.spyOn(apiClient, "PATCH").mockImplementation(async (_path, options) => {
    if (blockEdit && reservations.some((record) => record.status === "confirmed"))
      return conflict();
    rooms = rooms.map((room) => ({
      ...room,
      ...(options as { body: Record<string, unknown> }).body,
      bookable: false,
      revision: room.revision + 1,
    }));
    return response(rooms[0]);
  });
  vi.spyOn(apiClient, "PUT").mockImplementation(async (path, options) => {
    if (path === "/api/rooms/{roomId}/permissions") {
      const body = (options as { body: Record<string, unknown> }).body;
      rooms = rooms.map((room) => ({
        ...room,
        bookable: body.mode !== "closed",
        reservationMode: body.mode,
        reservationHours: body.hours,
        revision: room.revision + 1,
      })) as StaffRoom[];
      return response(rooms[0]);
    }
    policy = {
      ...policy,
      ...(options as { body: Record<string, unknown> }).body,
      revision: policy.revision + 1,
    };
    return response(policy);
  });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  vi.restoreAllMocks();
});
function mount(path = "/room-management", client?: QueryClient) {
  const cache =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 60_000 }, mutations: { retry: false } },
    });
  if (!client) clients.push(cache);
  const view = render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/room-management" element={<RoomManagementPage />} />
          <Route path="/room-management/policy" element={<RoomPolicyPage />} />
          <Route path="/room-management/closures" element={<RoomClosuresPage />} />
          <Route path="/room-management/reservations" element={<StaffReservationsPage />} />
          <Route path="/" element={<h1>Home destination</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, cache };
}
describe("staff room management workflows", () => {
  it.each(["coordinator", "administrator"])(
    "lets %s create a discovered room and enable calculated free time",
    async (role) => {
      account.role = role;
      rooms = [];
      mount();
      fireEvent.click(await screen.findByRole("button", { name: "Discovered teaching rooms" }));
      fireEvent.click(await screen.findByRole("button", { name: "Create room from Discovered A" }));
      expect((screen.getByLabelText("Verified capacity") as HTMLInputElement).value).toBe("");
      expect(calls(vi.mocked(apiClient.POST))).toHaveLength(0);
      fireEvent.change(screen.getByLabelText("Building"), {
        target: { value: "Fictional learning centre" },
      });
      fireEvent.change(screen.getByLabelText("Verified capacity"), { target: { value: "8" } });
      fireEvent.click(screen.getByRole("button", { name: "Continue to availability" }));
      await screen.findByText(/Discovered A saved/);
      expect(rooms[0]?.bookable).toBe(false);
      await screen.findByText("12:00–18:00");
      expect(screen.queryByLabelText(/I verified these details/)).toBeNull();
      expect(calls(vi.mocked(apiClient.PUT))).toHaveLength(0);
      fireEvent.click(screen.getByRole("button", { name: "Enable booking" }));
      await screen.findByText("Discovered A is enabled for booking.");
      expect(calls(vi.mocked(apiClient.POST)).map(([path]) => path)).toEqual(["/api/rooms"]);
      expect(calls(vi.mocked(apiClient.PUT))[0]).toEqual([
        "/api/rooms/{roomId}/permissions",
        expect.objectContaining({
          body: {
            revision: rooms[0]!.revision - 1,
            mode: "all-free",
            hours: [],
            scheduleDerived: true,
          },
        }),
      ]);
      fireEvent.click(screen.getByRole("button", { name: "Room catalogue" }));
      expect(screen.getByText("Bookable")).toBeTruthy();
    },
  );
  it("assigns a discovered label through the existing room editor without inventing room data", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Discovered teaching rooms" }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Assign to existing room.*Discovered A/ }),
    );
    await screen.findByRole("option", { name: "Study 101 · Learning centre" });
    fireEvent.change(await screen.findByLabelText("Existing room"), {
      target: { value: fictionalRoom.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open room editor" }));
    await screen.findByLabelText("Teaching-room labels (one per line)");
    expect(
      (screen.getByLabelText("Teaching-room labels (one per line)") as HTMLTextAreaElement).value,
    ).toContain("Discovered A");
    fireEvent.click(screen.getByRole("button", { name: "Save room" }));
    await screen.findByText(/Study 101 saved/);
    expect(calls(vi.mocked(apiClient.PATCH))[0]?.[1]?.body).toMatchObject({
      revision: 1,
      capacity: 8,
      aliases: expect.arrayContaining(["Study-101", "Discovered A"]),
    });
  });
  it("requires a calculated free period before saving selected weekly permissions", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Study 101" }));
    fireEvent.click(screen.getByRole("button", { name: "Save room" }));
    await screen.findByText("12:00–18:00");
    fireEvent.change(screen.getByLabelText("Reservation permissions"), {
      target: { value: "selected-weekly" },
    });
    const save = screen.getByRole("button", { name: "Save permissions" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(calls(vi.mocked(apiClient.PUT))).toHaveLength(0);
    fireEvent.click(screen.getByRole("checkbox", { name: /12:00–18:00/ }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "13:00" } });
    fireEvent.change(screen.getByLabelText("Until"), { target: { value: "17:00" } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await screen.findByText("Study 101 booking permissions saved.");
    expect(calls(vi.mocked(apiClient.PUT))[0]).toEqual([
      "/api/rooms/{roomId}/permissions",
      expect.objectContaining({
        body: {
          revision: 2,
          mode: "selected-weekly",
          hours: [{ day: 3, startTime: "13:00", endTime: "17:00" }],
          scheduleDerived: true,
        },
      }),
    ]);
  });
  it("protects archival and preserves the form while affected bookings are explicitly cancelled", async () => {
    blockEdit = true;
    const first = mount(),
      firstUI = within(first.container);
    fireEvent.click(await firstUI.findByRole("button", { name: "Edit Study 101" }));
    fireEvent.click(firstUI.getByLabelText("Active room"));
    fireEvent.click(firstUI.getByRole("button", { name: "Save room" }));
    const link = await firstUI.findByRole("link", { name: "Review reservation (new tab)" });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("href")).toBe(
      `/room-management/reservations?reservation=${fictionalReservation.id}`,
    );
    expect(rooms[0]?.active).toBe(true);
    expect(calls(vi.mocked(apiClient.POST))).toHaveLength(0);
    const second = mount(
        `/room-management/reservations?reservation=${fictionalReservation.id}`,
        first.cache,
      ),
      secondUI = within(second.container);
    fireEvent.click(
      await secondUI.findByRole("button", { name: /Cancel reservation for Study 101/ }),
    );
    fireEvent.change(secondUI.getByLabelText("Reason (required)"), {
      target: { value: "Room maintenance approved" },
    });
    fireEvent.click(
      within(secondUI.getByRole("dialog")).getByRole("button", { name: "Cancel reservation" }),
    );
    await secondUI.findByText(/Reservation for Study 101 cancelled/);
    expect((firstUI.getByLabelText("Active room") as HTMLInputElement).checked).toBe(false);
    fireEvent.click(firstUI.getByRole("button", { name: "Save room" }));
    await firstUI.findByText(/The room is archived/);
    expect(rooms[0]?.active).toBe(false);
  });
  it("sends targeted staff cancellation only with a nonblank reason and blocks duplicate submits", async () => {
    let finish!: (value: never) => void;
    vi.mocked(apiClient.POST).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    mount(`/room-management/reservations?reservation=${fictionalReservation.id}`);
    fireEvent.click(
      await screen.findByRole("button", { name: /Cancel reservation for Study 101/ }),
    );
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "  " } });
    fireEvent.submit(screen.getByLabelText("Reason (required)").closest("form")!);
    await screen.findByText("Enter a cancellation or removal reason.");
    expect(vi.mocked(apiClient.POST)).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Reason (required)"), {
      target: { value: "  Maintenance  " },
    });
    const submit = within(screen.getByRole("dialog")).getByRole("button", {
      name: "Cancel reservation",
    });
    submit.focus();
    fireEvent.submit(submit.closest("form")!);
    fireEvent.submit(submit.closest("form")!);
    await waitFor(() => expect(vi.mocked(apiClient.POST)).toHaveBeenCalledOnce());
    expect(document.activeElement).toBe(submit);
    expect(calls(vi.mocked(apiClient.POST))[0]?.[1]).toMatchObject({
      params: { path: { reservationId: fictionalReservation.id } },
      body: { reason: "Maintenance" },
    });
    await act(async () => finish(response({ ...fictionalReservation, status: "cancelled" })));
    await screen.findByText(/Reservation for Study 101 cancelled/);
  });
  it("keeps cancellation failures actionable without claiming success", async () => {
    vi.mocked(apiClient.POST).mockRejectedValueOnce(new TypeError("Network lost"));
    mount("/room-management/reservations");
    fireEvent.click(await screen.findByRole("button", { name: /^Wednesday, 9 December 2026/ }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Cancel reservation for Study 101/ }),
    );
    fireEvent.change(screen.getByLabelText("Reason (required)"), {
      target: { value: "Maintenance" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel reservation" }),
    );
    await screen.findByText(/The result is unknown/);
    expect(screen.queryByText(/Reservation for Study 101 cancelled/)).toBeNull();
    expect((screen.getByLabelText("Reason (required)") as HTMLTextAreaElement).readOnly).toBe(true);
  });
  it("filters staff reservations by room, status and Cairo date range", async () => {
    mount("/room-management/reservations");
    fireEvent.click(await screen.findByRole("button", { name: /^Wednesday, 9 December 2026/ }));
    await screen.findByText("Fictional private project");
    fireEvent.change(screen.getByLabelText("Room", { selector: "select" }), {
      target: { value: fictionalRoom.id },
    });
    fireEvent.change(screen.getByLabelText("Reservation status"), { target: { value: "all" } });
    fireEvent.change(screen.getByLabelText("From date (Cairo)"), {
      target: { value: "2026-12-09" },
    });
    fireEvent.change(screen.getByLabelText("Through date (Cairo)"), {
      target: { value: "2026-12-10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply reservation filters" }));
    await waitFor(() =>
      expect(
        calls(vi.mocked(apiClient.GET)).some(
          ([path, args]) =>
            path === "/api/rooms/staff/reservations" &&
            args?.params?.query?.dateFrom === "2026-12-09" &&
            args.params.query.roomId === fictionalRoom.id &&
            args.params.query.status === "all",
        ),
      ).toBe(true),
    );
  });
  it("can load room choices beyond the first catalogue page", async () => {
    rooms = Array.from({ length: 51 }, (_, index) => ({
      ...fictionalRoom,
      id: `d720${index.toString(16).padStart(20, "0")}`,
      code: `Study ${index + 1}`,
    }));
    mount("/room-management/closures");
    fireEvent.click(await screen.findByRole("button", { name: "Load more room choices" }));
    await screen.findByRole("option", { name: "Study 51 · Learning centre" });
    fireEvent.change(screen.getByLabelText("Room", { selector: "select" }), {
      target: { value: rooms[50]!.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply closure filters" }));
    await waitFor(() =>
      expect(
        calls(vi.mocked(apiClient.GET)).some(
          ([path, args]) =>
            path === "/api/rooms/staff/blocks" && args?.params?.query?.roomId === rooms[50]!.id,
        ),
      ).toBe(true),
    );
  });
  it("creates Cairo closures, retains history and requires a reason to remove one", async () => {
    mount(`/room-management/closures?room=${fictionalRoom.id}`);
    fireEvent.click(await screen.findByRole("button", { name: "Create closure" }));
    fireEvent.change(screen.getByLabelText("Closure starts (Cairo)"), {
      target: { value: "2026-12-09T12:00" },
    });
    fireEvent.change(screen.getByLabelText("Closure ends (Cairo)"), {
      target: { value: "2026-12-09T13:00" },
    });
    fireEvent.change(screen.getByLabelText("Closure reason"), { target: { value: "Maintenance" } });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Create closure" }),
    );
    await screen.findByText(/Closure for Study 101 created/);
    expect(calls(vi.mocked(apiClient.POST))[0]?.[1]?.body).toMatchObject({
      roomId: fictionalRoom.id,
      startsAt: "2026-12-09T10:00:00.000Z",
      endsAt: "2026-12-09T11:00:00.000Z",
      reason: "Maintenance",
    });
    fireEvent.click(screen.getByRole("button", { name: /Remove closure for Study 101/ }));
    fireEvent.change(screen.getByLabelText("Reason (required)"), {
      target: { value: "Repairs complete" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Remove closure" }),
    );
    await screen.findByText(/Closure for Study 101 removed/);
    fireEvent.change(screen.getByLabelText("Closure view"), { target: { value: "history" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply closure filters" }));
    await screen.findByText("Removed");
    expect(screen.getByText(/Repairs complete/)).toBeTruthy();
  });
  it("preserves a closure form when an ongoing reservation blocks it", async () => {
    blockEdit = true;
    reservations = [
      { ...fictionalReservation, startsAt: "2026-12-08T05:00:00Z", endsAt: "2026-12-09T12:00:00Z" },
    ];
    mount(`/room-management/closures?room=${fictionalRoom.id}`);
    fireEvent.click(await screen.findByRole("button", { name: "Create closure" }));
    fireEvent.change(screen.getByLabelText("Closure starts (Cairo)"), {
      target: { value: "2026-12-09T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Closure ends (Cairo)"), {
      target: { value: "2026-12-09T11:00" },
    });
    fireEvent.change(screen.getByLabelText("Closure reason"), {
      target: { value: "Preserve this reason" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Create closure" }),
    );
    await screen.findByRole("link", { name: "Review reservation (new tab)" });
    expect((screen.getByLabelText("Closure reason") as HTMLTextAreaElement).value).toBe(
      "Preserve this reason",
    );
    expect(blocks).toHaveLength(0);
  });
  it("validates policy multiples and reloads a stale revision explicitly", async () => {
    vi.mocked(apiClient.PUT).mockResolvedValueOnce({
      error: { message: "Booking policy changed. Reload and retry." },
      response: new Response(null, { status: 409 }),
    } as never);
    mount("/room-management/policy");
    await screen.findByLabelText("Booking increment (minutes)");
    fireEvent.change(screen.getByLabelText("Maximum duration (minutes)"), {
      target: { value: "100" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save booking limits" }));
    await screen.findByText(
      "Maximum duration must be a positive multiple of the booking increment.",
    );
    expect(vi.mocked(apiClient.PUT)).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Maximum duration (minutes)"), {
      target: { value: "90" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save booking limits" }));
    await screen.findByText("Booking policy changed. Reload and retry.");
    expect((screen.getByLabelText("Maximum duration (minutes)") as HTMLInputElement).value).toBe(
      "90",
    );
    policy = { ...policy, revision: 4, maxDurationMinutes: 60 };
    fireEvent.click(screen.getByRole("button", { name: "Reload current limits" }));
    await screen.findByText("Loaded the latest limits. Unsaved entries were replaced.");
    expect((screen.getByLabelText("Maximum duration (minutes)") as HTMLInputElement).value).toBe(
      "60",
    );
    fireEvent.click(screen.getByRole("button", { name: "Save booking limits" }));
    await screen.findByText(/Booking limits saved/);
    expect(calls(vi.mocked(apiClient.PUT)).at(-1)?.[1]?.body?.revision).toBe(4);
  });
  it("recovers from catalogue errors and shows empty views honestly", async () => {
    failList = true;
    mount();
    await screen.findByText("We couldn’t load this information.");
    failList = false;
    rooms = [];
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("No rooms in this view.");
  });
  it.each(["normal-student", "advising-student", "advisor"])(
    "does not fetch staff owner details or expose staff navigation to %s",
    async (role) => {
      account.role = role;
      mount("/room-management/reservations");
      await screen.findByText("Home destination");
      expect(vi.mocked(apiClient.GET)).not.toHaveBeenCalled();
      expect(workspaceNavigation(role).some((item) => item.to.startsWith("/room-management"))).toBe(
        false,
      );
      expect(
        searchEntries(role, workspaceNavigation(role)).some((item) =>
          item.to.startsWith("/room-management"),
        ),
      ).toBe(false);
    },
  );
  it.each(["administrator", "coordinator"])(
    "exposes all staff room destinations in workspace search for %s",
    (role) => {
      const pages = searchEntries(role, workspaceNavigation(role));
      expect(
        pages.filter((page) => page.to.startsWith("/room-management")).map((page) => page.to),
      ).toEqual(
        expect.arrayContaining([
          "/room-management",
          "/room-management/reservations",
          "/room-management/closures",
          "/room-management/policy",
        ]),
      );
    },
  );
});
