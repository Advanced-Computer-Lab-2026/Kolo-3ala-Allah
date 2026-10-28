// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { RouteMetadata } from "./RouteMetadata";

afterEach(() => {
  cleanup();
  document.title = "";
});
describe("route metadata", () => {
  it.each([
    ["/login", "Sign in | Chronos"],
    ["/reset-password", "Reset password | Chronos"],
    ["/timetable/print?student=private-student-id", "Print timetable | Chronos"],
    ["/academic-history?student=private-student-id", "Academic history | Chronos"],
    ["/unknown/private-student-id", "Workspace | Chronos"],
  ])("uses a descriptive, private title for %s", (path, expected) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <RouteMetadata />
      </MemoryRouter>,
    );
    expect(document.title).toBe(expected);
    expect(document.title).not.toContain("private-student-id");
  });
  it("updates the title when navigating between routes", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <RouteMetadata />
        <Link to="/courses">Courses</Link>
        <Link to="/wallet">Wallet</Link>
      </MemoryRouter>,
    );
    expect(document.title).toBe("Home | Chronos");
    fireEvent.click(screen.getByRole("link", { name: "Courses" }));
    expect(document.title).toBe("Course catalogue | Chronos");
    fireEvent.click(screen.getByRole("link", { name: "Wallet" }));
    expect(document.title).toBe("Wallet | Chronos");
  });
});
