import { afterEach, describe, expect, it, vi } from "vitest";
import { ScheduleWorkflow } from "./model.js";
import { getScheduleSummary } from "./service.js";

afterEach(() => vi.restoreAllMocks());

describe("current-term schedule summary", () => {
  it("looks up only the student's current term and derives status from its actions", async () => {
    const find = vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [
          { action: "draft", occurredAt: new Date("2026-09-29T12:00:00Z") },
          { action: "ready-for-student-review", occurredAt: new Date("2026-09-30T09:00:00Z") },
        ],
      }),
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);

    expect(await getScheduleSummary("student-1", "advising-student", "term-1")).toEqual({
      status: "ready-for-student-review",
      blockingStep: null,
      updatedAt: "2026-09-30T09:00:00.000Z",
    });
    expect(find).toHaveBeenCalledWith({ studentUserId: "student-1", academicTermId: "term-1" });
  });

  it.each(["normal-student", "advising-student"] as const)(
    "does not read another term when a %s has no current term",
    async (role) => {
      const find = vi.spyOn(ScheduleWorkflow, "findOne");
      expect(await getScheduleSummary("student-1", role, null)).toEqual({
        status: role === "normal-student" ? "not-assigned" : "not-started",
        blockingStep: null,
        updatedAt: null,
      });
      expect(find).not.toHaveBeenCalled();
    },
  );

  it("returns the initial status when the current term has no workflow", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => null,
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);
    expect(await getScheduleSummary("student-1", "normal-student", "term-1")).toEqual({
      status: "not-assigned",
      blockingStep: null,
      updatedAt: null,
    });
  });
});
