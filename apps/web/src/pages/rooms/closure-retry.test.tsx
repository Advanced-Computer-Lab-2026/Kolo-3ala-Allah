// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RoomBlockDialog } from "./components/RoomBlockDialog";
import { fictionalBlock } from "./staff-room-fixtures";
const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("./staff-queries", () => ({ useCreateStaffBlock: () => ({ mutateAsync: mutate }) }));
vi.mock("./components/StaffRoomPicker", () => ({
  StaffRoomPicker: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select
      aria-label="Room to close"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="room">Fictional room</option>
    </select>
  ),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mutate.mockReset();
});
it("warns about cancellation and reuses its key after an uncertain response", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-08T06:00:00Z"));
  mutate
    .mockRejectedValueOnce(new Error("Network timeout"))
    .mockResolvedValueOnce({ ...fictionalBlock, cancelledReservationCount: 2 });
  const done = vi.fn();
  render(<RoomBlockDialog roomId="room" onClose={vi.fn()} onDone={done} />);
  expect(screen.getByText(/automatically cancels overlapping future/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Closure starts (Cairo)"), {
    target: { value: "2026-12-09T10:00" },
  });
  fireEvent.change(screen.getByLabelText("Closure ends (Cairo)"), {
    target: { value: "2026-12-09T11:00" },
  });
  fireEvent.change(screen.getByLabelText("Closure reason"), {
    target: { value: "Fictional maintenance" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create closure" }));
  await screen.findByText(/The result is uncertain/);
  expect((screen.getByLabelText("Closure reason") as HTMLTextAreaElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Create closure" }));
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(mutate.mock.calls[0]![0]).toEqual(mutate.mock.calls[1]![0]);
  expect(mutate.mock.calls[0]![0].requestKey).toMatch(/^[a-f\d-]{36}$/);
  expect(done.mock.calls[0]![0].cancelledReservationCount).toBe(2);
});
