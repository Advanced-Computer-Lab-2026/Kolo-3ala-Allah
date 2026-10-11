import { describe, expect, it } from "vitest";
import { enrollmentStatusLabel } from "./StudentDetailsDrawer";

describe("enrollment status label", () => {
  it("does not invent an active enrollment when the source value is missing", () => {
    expect(enrollmentStatusLabel(null)).toBe("Not recorded");
    expect(enrollmentStatusLabel("inactive")).toBe("inactive");
  });
});
