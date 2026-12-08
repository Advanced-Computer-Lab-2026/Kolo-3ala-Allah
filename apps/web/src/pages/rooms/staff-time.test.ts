import { describe, expect, it } from "vitest";
import { cairoWallInstants } from "./staff-time";
describe("staff closure Cairo wall time conversion", () => {
  it("ignores the host timezone and emits UTC instants", () =>
    expect(cairoWallInstants("2026-12-09T10:00")).toEqual(["2026-12-09T08:00:00.000Z"]));
  it("rejects invalid dates and the missing spring hour", () => {
    expect(cairoWallInstants("2026-02-29T10:00")).toEqual([]);
    expect(cairoWallInstants("2026-04-24T00:30")).toEqual([]);
    expect(cairoWallInstants("2026-04-24T01:30")).toEqual(["2026-04-23T22:30:00.000Z"]);
  });
  it("requires a distinct occurrence for repeated autumn times", () =>
    expect(cairoWallInstants("2026-10-29T23:30")).toEqual([
      "2026-10-29T20:30:00.000Z",
      "2026-10-29T21:30:00.000Z",
    ]));
});
