// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { NotificationInbox } from "./NotificationInbox";

const mocks = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("../api/notifications", () => ({
  useNotificationInbox: () => ({
    data: {
      pages: [
        {
          unreadCount: 1,
          items: [
            {
              id: "notice-1",
              title: "Schedule ready",
              body: "Please review your schedule.",
              readAt: null,
              createdAt: "2026-10-01T10:00:00Z",
              actionUrl: "/schedule",
            },
            {
              id: "notice-2",
              title: "Payment received",
              body: "Payment recorded.",
              readAt: "2026-10-02T10:00:00Z",
              createdAt: "2026-10-01T10:00:00Z",
              actionUrl: "/wallet",
            },
          ],
        },
      ],
    },
    isPending: false,
    isError: false,
  }),
  useMarkNotificationRead: () => ({ mutate: mocks.mutate, isPending: false, isError: false }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("names notification actions by their target and marks only the selected item read", () => {
  render(
    <MemoryRouter>
      <NotificationInbox />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "View details for Schedule ready" }).getAttribute("href"),
  ).toBe("/schedule");
  expect(
    screen.getByRole("link", { name: "View details for Payment received" }).getAttribute("href"),
  ).toBe("/wallet");
  fireEvent.click(screen.getByRole("button", { name: "Mark Schedule ready as read" }));
  expect(mocks.mutate).toHaveBeenCalledExactlyOnceWith("notice-1");
  expect(screen.queryByRole("button", { name: "Mark Payment received as read" })).toBeNull();
});
