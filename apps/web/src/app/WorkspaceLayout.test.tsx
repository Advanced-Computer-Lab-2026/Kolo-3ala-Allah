// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceLayout } from "./WorkspaceLayout";

const state = vi.hoisted(() => ({ role: "coordinator" }));
vi.mock("../pages/accounts/session", () => ({
  useAccount: () => ({ data: { role: state.role } }),
}));
vi.mock("../pages/accounts/LogoutButton", () => ({
  LogoutButton: () => <button>Sign out</button>,
}));
vi.mock("../shared/api/notifications", () => ({ useUnreadNotificationCount: () => ({ data: 0 }) }));
afterEach(cleanup);

describe("workspace navigation", () => {
  it("makes advisor management reachable for a coordinator", () => {
    state.role = "coordinator";
    render(
      <MemoryRouter>
        <WorkspaceLayout />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /Advisors/ }).getAttribute("href")).toBe(
      "/accounts/advisors",
    );
    expect(screen.getByRole("link", { name: /Templates/ }).getAttribute("href")).toBe(
      "/schedule-templates",
    );
  });

  it("keeps student tasks reachable without exposing coordinator tools", () => {
    state.role = "advising-student";
    render(
      <MemoryRouter>
        <WorkspaceLayout />
      </MemoryRouter>,
    );
    for (const name of [
      "Timetable",
      "Schedule",
      "Wallet",
      "History",
      "Transcript",
      "Preferences",
    ]) {
      expect(screen.getByRole("link", { name: new RegExp(name) })).toBeTruthy();
    }
    expect(screen.queryByRole("link", { name: /Advisors/ })).toBeNull();
  });
});
