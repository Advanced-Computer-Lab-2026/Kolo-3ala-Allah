import { expect, it } from "vitest";
import { calculateCreditHourAllowance } from "./academic-policy.js";

it.each([
  [3, 34, 26],
  [4, 34, 26],
  [5, 30, 23],
  [6, 30, 23],
  [7, 28, 21],
  [8, 24, 18],
  [10, 24, 18],
])(
  "calculates semester %i allowances and rounds probation hours up",
  (semester, standard, reduced) => {
    expect(calculateCreditHourAllowance(semester, "good-academic-standing")).toEqual({
      standardHours: standard,
      allowedHours: standard,
      reductionPercent: 0,
    });
    expect(calculateCreditHourAllowance(semester, "probation")).toEqual({
      standardHours: standard,
      allowedHours: reduced,
      reductionPercent: 25,
    });
  },
);

it.each([null, undefined, 0, 1, 2, -1, 3.5])(
  "does not invent an allowance for semester %s",
  (semester) => {
    expect(calculateCreditHourAllowance(semester, "probation")).toBeNull();
  },
);

it("requires recorded academic standing", () => {
  expect(calculateCreditHourAllowance(5, null)).toBeNull();
});
