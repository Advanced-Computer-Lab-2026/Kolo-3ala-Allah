// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GoogleCalendarPanel } from "./GoogleCalendarPanel";
const mocks = vi.hoisted(() => ({ status: vi.fn(), action: vi.fn() }));
vi.mock("../../../shared/api/calendar", () => ({
  calendarStatus: mocks.status,
  calendarAction: mocks.action,
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/schedule");
});
describe("Google Calendar controls", () => {
  it("connects when configured and communicates unavailable setup", async () => {
    mocks.status.mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    mocks.action.mockResolvedValue("Opening Google authorization…");
    const view = render(<GoogleCalendarPanel canSync />);
    fireEvent.click(await screen.findByRole("button", { name: "Connect Google Calendar" }));
    await waitFor(() => expect(mocks.action).toHaveBeenCalledWith("connect"));
    view.unmount();
    mocks.status.mockResolvedValue({ configured: false, connected: false, lastSyncedAt: null });
    render(<GoogleCalendarPanel canSync />);
    expect(
      (
        (await screen.findByRole("button", {
          name: "Connect Google Calendar",
        })) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("shows pending feedback, sync counts, failures and retry actions", async () => {
    mocks.status.mockResolvedValue({ configured: true, connected: true, lastSyncedAt: null });
    let resolve!: (value: string) => void;
    mocks.action.mockImplementationOnce(
      () =>
        new Promise<string>((done) => {
          resolve = done;
        }),
    );
    render(<GoogleCalendarPanel canSync />);
    fireEvent.click(await screen.findByRole("button", { name: "Sync schedule" }));
    expect(
      (screen.getByRole("button", { name: "Synchronizing…" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    resolve("Schedule synchronized: 1 created, 0 updated, 0 removed.");
    expect(await screen.findByRole("status")).toHaveProperty(
      "textContent",
      "Schedule synchronized: 1 created, 0 updated, 0 removed.",
    );
    mocks.action.mockRejectedValueOnce(new Error("Retry Sync safely"));
    fireEvent.click(screen.getByRole("button", { name: "Sync schedule" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Retry Sync safely");
    mocks.action.mockResolvedValueOnce("Disconnected. Existing events remain in Google Calendar.");
    fireEvent.click(screen.getByRole("button", { name: "Disconnect Google Calendar" }));
    await waitFor(() => expect(mocks.action).toHaveBeenCalledWith("disconnect"));
  });
  it("offers reconnect immediately after revoked access", async () => {
    mocks.status
      .mockResolvedValueOnce({ configured: true, connected: true, lastSyncedAt: null })
      .mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    mocks.action.mockRejectedValueOnce(new Error("Google access was revoked. Connect again."));
    render(<GoogleCalendarPanel canSync />);
    fireEvent.click(await screen.findByRole("button", { name: "Sync schedule" }));
    expect(await screen.findByRole("button", { name: "Connect Google Calendar" })).toBeTruthy();
  });
  it("explains why a review-ready schedule cannot be synced while keeping disconnect available", async () => {
    mocks.status.mockResolvedValue({ configured: true, connected: true, lastSyncedAt: null });
    render(<GoogleCalendarPanel canSync={false} />);
    const sync = await screen.findByRole("button", { name: "Sync schedule" });
    expect((sync as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/A schedule ready for student review is not final/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Disconnect Google Calendar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
  it("explains a first connection's missing permission and clears stale callback markers", async () => {
    window.history.replaceState(
      {},
      "",
      "/schedule?google=error&reason=missing-permission&keep=1#details",
    );
    mocks.status.mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    const view = render(<GoogleCalendarPanel canSync />);
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("select the permission to create and manage Chronos calendars"),
    );
    expect(await screen.findByRole("button", { name: "Connect Google Calendar" })).toBeTruthy();
    expect(window.location.search).toBe("?keep=1");
    expect(window.location.hash).toBe("#details");
    view.unmount();
    render(<GoogleCalendarPanel canSync />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it.each([
    ["invalid-state", "another sign-in session"],
    ["configuration", "exact callback URI"],
    ["offline-access", "offline calendar access"],
    ["provider-unavailable", "server connectivity"],
  ])("shows recovery for %s", async (reason, message) => {
    window.history.replaceState({}, "", `/schedule?google=error&reason=${reason}`);
    mocks.status.mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    render(<GoogleCalendarPanel canSync />);
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining(message),
    );
  });
  it("does not reflect arbitrary OAuth payloads into error messages", async () => {
    window.history.replaceState({}, "", "/schedule?google=error&reason=secret-provider-payload");
    mocks.status.mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    render(<GoogleCalendarPanel canSync />);
    expect(await screen.findByRole("alert")).not.toHaveProperty(
      "textContent",
      expect.stringContaining("secret-provider-payload"),
    );
  });
  it("recovers from status errors and explains OAuth errors", async () => {
    window.history.replaceState({}, "", "/schedule?google=error");
    mocks.status.mockRejectedValueOnce(new Error("Connection unavailable"));
    render(<GoogleCalendarPanel canSync />);
    expect(await screen.findByText("Connection unavailable")).toBeTruthy();
    mocks.status.mockResolvedValue({ configured: true, connected: false, lastSyncedAt: null });
    fireEvent.click(screen.getByRole("button", { name: "Retry connection status" }));
    expect(await screen.findByRole("button", { name: "Connect Google Calendar" })).toBeTruthy();
  });
});
