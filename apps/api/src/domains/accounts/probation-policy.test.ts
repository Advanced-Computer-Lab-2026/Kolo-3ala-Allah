
import { describe, expect, it } from "vitest";
import {
  hasTwoConsecutiveProbationSemesters,
  hasConsecutiveTermProbation,
} from "./probation-policy.js";

describe("REQ-118: Consecutive probation detection", () => {
  it("detects two consecutive probation semesters", () => {
    expect(
      hasTwoConsecutiveProbationSemesters([
        { semester: 5, standing: "probation" },
        { semester: 6, standing: "probation" },
      ]),
    ).toBe(true);
  });

  it("does not warn after only one probation semester", () => {
    expect(
      hasTwoConsecutiveProbationSemesters([
        { semester: 5, standing: "good-academic-standing" },
        { semester: 6, standing: "probation" },
      ]),
    ).toBe(false);
  });

  it("does not warn when probation semesters are not consecutive", () => {
    expect(
      hasTwoConsecutiveProbationSemesters([
        { semester: 5, standing: "probation" },
        { semester: 7, standing: "probation" },
      ]),
    ).toBe(false);
  });

  it("does not warn when the latest semester is good standing", () => {
    expect(
      hasTwoConsecutiveProbationSemesters([
        { semester: 5, standing: "probation" },
        { semester: 6, standing: "good-academic-standing" },
      ]),
    ).toBe(false);
  });
});

describe("REQ-118: Academic term probation detection", () => {
  const terms = [
    {
      id: "winter-2025",
      season: "winter" as const,
      startsAt: new Date("2025-01-01"),
    },
    {
      id: "spring-2025",
      season: "spring" as const,
      startsAt: new Date("2025-05-01"),
    },
    {
      id: "summer-2025",
      season: "summer" as const,
      startsAt: new Date("2025-07-01"),
    },
    {
      id: "winter-2026",
      season: "winter" as const,
      startsAt: new Date("2026-01-01"),
    },
  ];

  it("detects probation in two consecutive regular semesters", () => {
    expect(
      hasConsecutiveTermProbation(
        [
          { academicTermId: "winter-2025", standing: "probation" },
          { academicTermId: "spring-2025", standing: "probation" },
        ],
        terms,
      ),
    ).toBe(true);
  });

  it("ignores summer when checking consecutive semesters", () => {
    expect(
      hasConsecutiveTermProbation(
        [
          { academicTermId: "spring-2025", standing: "probation" },
          {
            academicTermId: "summer-2025",
            standing: "good-academic-standing",
          },
          { academicTermId: "winter-2026", standing: "probation" },
        ],
        terms,
      ),
    ).toBe(true);
  });

  it("does not warn if an intervening regular semester is missing", () => {
    expect(
      hasConsecutiveTermProbation(
        [
          { academicTermId: "winter-2025", standing: "probation" },
          { academicTermId: "winter-2026", standing: "probation" },
        ],
        terms,
      ),
    ).toBe(false);
  });

  it("does not warn if the latest regular semester is good standing", () => {
    expect(
      hasConsecutiveTermProbation(
        [
          { academicTermId: "winter-2025", standing: "probation" },
          {
            academicTermId: "spring-2025",
            standing: "good-academic-standing",
          },
        ],
        terms,
      ),
    ).toBe(false);
  });
});
