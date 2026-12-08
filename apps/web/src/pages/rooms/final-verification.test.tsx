// @vitest-environment happy-dom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { useMyRoomMonth } from "./queries";
import { useStaffReservationMonth } from "./staff-queries";
import { RoomMonthCalendar } from "./components/RoomMonthCalendar";
import { StaffReasonDialog } from "./components/StaffReasonDialog";

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
  vi.restoreAllMocks();
});
function mount(component: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(<QueryClientProvider client={client}>{component}</QueryClientProvider>);
}
function Month({ staff }: { staff: boolean }) {
  const [date, set] = useState("2026-12-09");
  const own = useMyRoomMonth(date, "all");
  const team = useStaffReservationMonth(date, { status: "all" }, staff);
  const query = staff ? team : own;
  return (
    <>
      <RoomMonthCalendar value={date} onChange={set} today="2026-12-08" />
      <p role="status">
        {query.isPending
          ? "Loading complete month"
          : query.isError
            ? "Month failed"
            : `${staff ? team.data?.total : own.data?.length} loaded`}
      </p>
      {query.isError && <button onClick={() => void query.refetch()}>Retry month</button>}
    </>
  );
}
it.each([false, true])(
  "keeps an interrupted month from replacing the current month (staff=%s)",
  async (staff) => {
    let firstSignal: AbortSignal | undefined;
    vi.spyOn(apiClient, "GET").mockImplementation(async (_path, args) => {
      const options = args as { params: { query: { dateFrom: string } }; signal: AbortSignal };
      if (options.params.query.dateFrom === "2026-12-01") {
        firstSignal = options.signal;
        return new Promise((_resolve, reject) =>
          options.signal.addEventListener("abort", () => reject(new Error("aborted")), {
            once: true,
          }),
        );
      }
      return {
        data: { items: [], total: 0, limit: 100, offset: 0 },
        response: new Response(),
      } as never;
    });
    mount(<Month staff={staff} />);
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    await screen.findByText("0 loaded");
    expect(firstSignal?.aborted).toBe(true);
    expect(screen.getByRole("heading", { name: "January 2027" })).toBeTruthy();
  },
);
it.each([false, true])(
  "does not report a partial month as complete after a later page failure (staff=%s)",
  async (staff) => {
    let failing = true;
    vi.spyOn(apiClient, "GET").mockImplementation(async (_path, args) => {
      const offset = (args as { params: { query: { offset: number } } }).params.query.offset;
      if (offset > 0 && failing) throw new Error("second page offline");
      return {
        data: { items: [{ id: String(offset) }], total: 2, limit: 100, offset },
        response: new Response(),
      } as never;
    });
    mount(<Month staff={staff} />);
    await screen.findByText("Month failed");
    expect(screen.queryByText("1 loaded")).toBeNull();
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry month" }));
    await screen.findByText("2 loaded");
  },
);
it("restores trigger focus after repeated reduced-motion dialog dismissal without invoking cancellation", async () => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const action = vi.fn();
  function Example() {
    const [open, set] = useState(false);
    return (
      <>
        <button onClick={() => set(true)}>Review fictional booking</button>
        {open && (
          <StaffReasonDialog
            title="Cancel fictional booking?"
            description="Fictional room and organizer"
            actionLabel="Cancel reservation"
            action={action}
            onClose={() => set(false)}
            onDone={() => set(false)}
          />
        )}
      </>
    );
  }
  render(<Example />);
  const trigger = screen.getByRole("button", { name: "Review fictional booking" });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog");
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(document.activeElement).toBe(trigger);
  expect(action).not.toHaveBeenCalled();
});
