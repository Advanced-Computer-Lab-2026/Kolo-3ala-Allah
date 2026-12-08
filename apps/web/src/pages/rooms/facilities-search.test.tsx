// @vitest-environment happy-dom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { RoomFacilityPicker } from "./components/RoomFacilityPicker";
import { RoomManagementPage } from "./RoomManagementPage";
import { RoomEditorDialog } from "./components/RoomEditorDialog";
import { fictionalRoom } from "./staff-room-fixtures";

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: "coordinator" }, isPending: false, isError: false }),
}));
vi.mock("../../shared/ui/messages", () => ({
  notify: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
const clients: QueryClient[] = [];
let failFacilities: boolean;
beforeEach(() => {
  failFacilities = false;
  vi.spyOn(apiClient, "GET").mockImplementation(async (path, args) => {
    const query = (args as { params?: { query?: { q?: string; offset?: number } } })?.params?.query;
    const offset = query?.offset ?? 0,
      q = query?.q ?? "";
    if (path === "/api/rooms/facilities")
      return failFacilities
        ? ({ error: {}, response: new Response(null, { status: 503 }) } as never)
        : ({
            data: { options: ["Whiteboard", "Projector", "Legacy scanner"] },
            response: new Response(),
          } as never);
    if (path === "/api/rooms/discovery")
      return {
        data: {
          items:
            q === "none" ? [] : [{ label: q || "Unmapped room", aliases: [q || "Unmapped room"] }],
          total: q === "none" ? 0 : 1,
          offset,
          limit: 10,
        },
        response: new Response(),
      } as never;
    return {
      data: {
        items: q === "none" ? [] : [{ ...fictionalRoom, code: q || `Page ${offset}` }],
        total: q ? (q === "none" ? 0 : 1) : 12,
        offset,
        limit: 10,
      },
      response: new Response(),
    } as never;
  });
});
afterEach(() => {
  cleanup();
  for (const client of clients) client.clear();
  clients.length = 0;
  vi.restoreAllMocks();
});
function mount(children: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}
function Picker({ initial = [] }: { initial?: string[] }) {
  const [value, setValue] = useState(initial);
  return <RoomFacilityPicker label="Facilities" value={value} onChange={setValue} />;
}
async function openPicker(label = "Facilities") {
  await waitFor(() =>
    expect((screen.getByLabelText(label) as HTMLButtonElement).disabled).toBe(false),
  );
  fireEvent.click(screen.getByLabelText(label));
}
it("supports multiple choices, preserves selections on reopen, clears them and restores focus", async () => {
  mount(<Picker />);
  await openPicker();
  fireEvent.click(screen.getByRole("checkbox", { name: "Whiteboard" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Projector" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(document.activeElement).toBe(screen.getByLabelText("Facilities"));
  expect(screen.getByLabelText("Facilities").textContent).toContain("Whiteboard · Projector");
  fireEvent.click(screen.getByLabelText("Facilities"));
  expect((screen.getByRole("checkbox", { name: "Projector" }) as HTMLInputElement).checked).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear selections" }));
  expect((screen.getByRole("checkbox", { name: "Projector" }) as HTMLInputElement).checked).toBe(
    false,
  );
});
it("retains legacy selections and closes only the dropdown on Escape", async () => {
  const escape = vi.fn();
  mount(
    <div onKeyDown={escape}>
      <Picker initial={["Legacy scanner", "Unlisted legacy equipment"]} />
    </div>,
  );
  await openPicker();
  expect(
    (screen.getByRole("checkbox", { name: "Unlisted legacy equipment" }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  fireEvent.keyDown(screen.getByRole("checkbox", { name: "Legacy scanner" }), { key: "Escape" });
  expect(escape).not.toHaveBeenCalled();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(document.activeElement).toBe(screen.getByLabelText("Facilities"));
});
it("preserves existing values on failure and recovers through retry", async () => {
  failFacilities = true;
  mount(<Picker initial={["Legacy scanner"]} />);
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Facilities").textContent).toContain("Legacy scanner");
  failFacilities = false;
  fireEvent.click(screen.getByRole("button", { name: "Retry facilities" }));
  await openPicker();
  expect(screen.getByRole("checkbox", { name: "Whiteboard" })).toBeTruthy();
});
it("closes when pointer or keyboard focus leaves the control", async () => {
  mount(
    <>
      <Picker />
      <button>Outside</button>
    </>,
  );
  await openPicker();
  fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(screen.getByLabelText("Facilities"));
  fireEvent.blur(screen.getByRole("checkbox", { name: "Whiteboard" }), {
    relatedTarget: screen.getByRole("button", { name: "Outside" }),
  });
  expect(screen.queryByRole("checkbox")).toBeNull();
});
it("saves selected staff facilities as strings and preserves existing review behavior", async () => {
  const patch = vi.spyOn(apiClient, "PATCH").mockResolvedValue({
    data: { ...fictionalRoom, bookable: false },
    response: new Response(),
  } as never);
  const done = vi.fn();
  mount(<RoomEditorDialog room={fictionalRoom} onClose={vi.fn()} onDone={done} />);
  await openPicker();
  fireEvent.click(screen.getByRole("checkbox", { name: "Projector" }));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  fireEvent.click(screen.getByRole("button", { name: "Save room" }));
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(patch).toHaveBeenCalledWith(
    "/api/rooms/{roomId}",
    expect.objectContaining({
      body: expect.objectContaining({ facilities: ["Whiteboard", "Projector"] }),
    }),
  );
  expect(done.mock.calls[0]![0].bookable).toBe(false);
});
it("submits catalogue searches, resets pagination, restores empty searches and remembers each tab", async () => {
  mount(<RoomManagementPage />);
  await screen.findByRole("heading", { name: "Page 0" });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("heading", { name: "Page 10" });
  fireEvent.change(screen.getByLabelText("Search rooms"), { target: { value: " C1.101 " } });
  fireEvent.submit(screen.getByRole("form", { name: "Search room catalogue" }));
  await screen.findByRole("heading", { name: "C1.101" });
  expect(vi.mocked(apiClient.GET)).toHaveBeenCalledWith(
    "/api/rooms",
    expect.objectContaining({
      params: { query: expect.objectContaining({ q: "C1.101", offset: 0 }) },
    }),
  );
  expect(screen.queryByRole("button", { name: "Refresh rooms" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Discovered teaching rooms" }));
  await screen.findByRole("heading", { name: "Unmapped room" });
  fireEvent.change(screen.getByLabelText("Search teaching-room labels"), {
    target: { value: "none" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await screen.findByText("0 unmapped teaching-room labels");
  expect(screen.queryByRole("button", { name: "Refresh discovery" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Room catalogue" }));
  expect((screen.getByLabelText("Search rooms") as HTMLInputElement).value).toBe(" C1.101 ");
  fireEvent.change(screen.getByLabelText("Search rooms"), { target: { value: "" } });
  fireEvent.submit(screen.getByRole("form", { name: "Search room catalogue" }));
  await screen.findByRole("heading", { name: "Page 0" });
});
