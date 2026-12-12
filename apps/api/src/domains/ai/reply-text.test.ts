import { describe, expect, it } from "vitest";
import { removeRequirementReferences } from "./reply-text.js";

describe("removeRequirementReferences", () => {
  it.each([
    ["See REQ-4 for details.", "See for details."],
    ["Requirements 4 and 5 apply.", " apply."],
    ["(REQ-4, REQ-5)", ""],
    ["[Requirement #12](https://example.test/12)", ""],
    ["**REQ_6–8**", ""],
    ["`req 9` and `requirement #10`", " and"],
    ["The feature is ready (REQ-4).", "The feature is ready."],
    ["The feature is ready (REQ-\n4).", "The feature is ready."],
    ["Internal REQ labels are hidden.", "Internal labels are hidden."],
    ["A normal sentence stays intact.", "A normal sentence stays intact."],
  ])("removes references from %s", (input, expected) => {
    expect(removeRequirementReferences(input)).toBe(expected);
  });
});
