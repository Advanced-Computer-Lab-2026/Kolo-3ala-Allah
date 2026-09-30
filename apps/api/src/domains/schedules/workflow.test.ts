import { expect, it } from "vitest";
import { deriveScheduleStatus } from "./workflow.js";

it("derives status from the last committed workflow action", () => {
  expect(
    deriveScheduleStatus("advising-student", [
      { action: "processed", occurredAt: new Date("2026-09-29T12:00:00Z") },
      { action: "reopened", occurredAt: new Date("2026-09-30T12:00:00Z") },
    ]),
  ).toEqual({ status: "reopened", blockingStep: null, updatedAt: "2026-09-30T12:00:00.000Z" });
  expect(
    deriveScheduleStatus("normal-student", [
      { action: "swap-completed", occurredAt: new Date("2026-09-30T12:00:00Z") },
    ]).status,
  ).toBe("swap-completed");
});
it("rejects actions belonging to the other student type", () => {
  expect(() =>
    deriveScheduleStatus("normal-student", [{ action: "processed", occurredAt: new Date() }]),
  ).toThrow("student type");
  expect(() =>
    deriveScheduleStatus("advising-student", [
      { action: "swap-completed", occurredAt: new Date() },
    ]),
  ).toThrow("student type");
});
