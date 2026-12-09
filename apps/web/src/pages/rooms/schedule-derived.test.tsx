// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { ReviewRoomDialog } from "./components/ReviewRoomDialog";
import { fictionalRoom } from "./staff-room-fixtures";
import {
  inspectWeeklyRoomAvailability,
  setRoomReservationPermissions,
} from "../../shared/api/staff-rooms";
vi.mock("../../shared/api/staff-rooms", async (original) => ({
  ...(await original<typeof import("../../shared/api/staff-rooms")>()),
  inspectWeeklyRoomAvailability: vi.fn(),
  setRoomReservationPermissions: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("shows derived free time and activates all periods without a verification checkbox", async () => {
  vi.mocked(inspectWeeklyRoomAvailability).mockResolvedValue({
    timezone: "Africa/Cairo",
    window: { startTime: "08:00", endTime: "18:00" },
    intervals: [{ day: 6, startTime: "12:45", endTime: "18:00" }],
  });
  vi.mocked(setRoomReservationPermissions).mockResolvedValue(fictionalRoom);
  const done = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ReviewRoomDialog
        room={{ ...fictionalRoom, bookable: false }}
        onClose={vi.fn()}
        onDone={done}
      />
    </QueryClientProvider>,
  );
  await screen.findByText("12:45–18:00");
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Enable booking" }));
  await waitFor(() =>
    expect(setRoomReservationPermissions).toHaveBeenCalledWith(fictionalRoom.id, {
      revision: fictionalRoom.revision,
      mode: "all-free",
      hours: [],
      scheduleDerived: true,
    }),
  );
  await waitFor(() => expect(done).toHaveBeenCalledWith("all-free"));
});
