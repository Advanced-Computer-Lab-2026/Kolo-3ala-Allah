import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./session";

describe("login return destination", () => {
  it.each([
    null,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/login?returnTo=/",
    "/reset-password",
    "/LOGIN/",
    "/reset-password/",
    "/ bad",
  ])("rejects unsafe or looping destination %s", (value) => {
    expect(safeReturnTo(value)).toBe("/");
  });
  it("preserves a local path and query", () => {
    expect(safeReturnTo("/schedules?term=1")).toBe("/schedules?term=1");
  });
});
