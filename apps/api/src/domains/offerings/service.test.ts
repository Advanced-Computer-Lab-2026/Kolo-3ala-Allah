import { afterEach, describe, expect, it, vi } from "vitest";
import { CourseOffering } from "./model.js";
import { isCourseCodeOffered } from "./service.js";

afterEach(() => vi.restoreAllMocks());

describe("course-code references (REQ-20)", () => {
  it.each([
    [{ _id: "offering" }, true],
    [null, false],
  ])("answers from CourseOffering.courseCode (%o)", async (found, expected) => {
    const exists = vi.spyOn(CourseOffering, "exists").mockResolvedValue(found as never);
    expect(await isCourseCodeOffered("CSEN 102")).toBe(expected);
    expect(exists).toHaveBeenCalledWith({ courseCode: "CSEN 102" });
  });
});
