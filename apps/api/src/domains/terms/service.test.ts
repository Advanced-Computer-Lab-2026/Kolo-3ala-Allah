import { describe, expect, it, vi } from "vitest";
import { AcademicTerm } from "./model.js";
import {
  assertBeforeTermDeadline,
  createTermService,
  DuplicateTermError,
  isBeforeTermDeadline,
  TermDeadlinePassedError,
} from "./service.js";
import type { CreateTermInput } from "./contract.js";

const input: CreateTermInput = {
  name: "Winter 2027",
  academicYear: "2027/2028",
  season: "winter",
  startsAt: "2027-09-19T00:00:00+03:00",
  endsAt: "2028-02-01T00:00:00+02:00",
  teachingStartsAt: "2027-09-26T00:00:00+03:00",
  teachingEndsAt: "2028-01-15T00:00:00+02:00",
  advisingDeadline: "2027-10-15T23:59:59+03:00",
  swapDeadline: "2027-10-10T23:59:59+03:00",
};

describe("createTerm", () => {
  it("persists every term and season date as a UTC instant", async () => {
    const create = vi.fn(async (doc: object) => {
      const term = new AcademicTerm(doc);
      await expect(term.validate()).resolves.toBeUndefined();
      return term;
    });
    const term = await createTermService({ create } as never).createTerm(input);
    const persisted = create.mock.calls[0]![0] as Record<string, unknown>;
    for (const field of [
      "startsAt",
      "endsAt",
      "teachingStartsAt",
      "teachingEndsAt",
      "advisingDeadline",
      "swapDeadline",
    ] as const) {
      expect(persisted[field]).toEqual(new Date(input[field]));
      expect(term[field]).toBe(new Date(input[field]).toISOString());
    }
    expect(term).toMatchObject({
      name: "Winter 2027",
      academicYear: "2027/2028",
      season: "winter",
      timezone: "Africa/Cairo",
      advisingDeadline: "2027-10-15T20:59:59.000Z",
      swapDeadline: "2027-10-10T20:59:59.000Z",
    });
    expect(term.id).toMatch(/^[a-f\d]{24}$/);
  });

  it("maps a duplicate academic year and season to a domain error", async () => {
    const create = vi.fn(async () => {
      throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
    });
    await expect(createTermService({ create } as never).createTerm(input)).rejects.toBeInstanceOf(
      DuplicateTermError,
    );
  });
});

describe("term deadline policy", () => {
  const term = {
    advisingDeadline: new Date("2027-10-15T20:59:59Z"),
    swapDeadline: new Date("2027-10-10T20:59:59Z"),
  };

  it("allows advising until the advising deadline and blocks it afterwards", () => {
    expect(isBeforeTermDeadline(term, "advising", new Date("2027-10-15T20:59:58Z"))).toBe(true);
    expect(isBeforeTermDeadline(term, "advising", term.advisingDeadline)).toBe(true);
    expect(isBeforeTermDeadline(term, "advising", new Date("2027-10-15T21:00:00Z"))).toBe(false);
    expect(() =>
      assertBeforeTermDeadline(term, "advising", new Date("2027-10-15T21:00:00Z")),
    ).toThrow(new TermDeadlinePassedError("advising"));
  });

  it("allows normal-student swaps until the swap deadline and blocks them afterwards", () => {
    const action = "normal-student-schedule-swap";
    expect(isBeforeTermDeadline(term, action, new Date("2027-10-10T20:59:59Z"))).toBe(true);
    expect(isBeforeTermDeadline(term, action, new Date("2027-10-10T21:00:00Z"))).toBe(false);
    expect(() => assertBeforeTermDeadline(term, action, new Date("2027-10-11T00:00:00Z"))).toThrow(
      "The whole-schedule swap deadline for this term has passed.",
    );
  });

  it("evaluates each deadline independently", () => {
    const between = new Date("2027-10-12T12:00:00Z");
    expect(isBeforeTermDeadline(term, "normal-student-schedule-swap", between)).toBe(false);
    expect(isBeforeTermDeadline(term, "advising", between)).toBe(true);
    expect(() => assertBeforeTermDeadline(term, "advising", between)).not.toThrow();
  });

  it("uses the server clock when no instant is supplied", () => {
    vi.useFakeTimers({ now: new Date("2027-10-16T00:00:00Z") });
    try {
      expect(isBeforeTermDeadline(term, "advising")).toBe(false);
      vi.setSystemTime(new Date("2027-10-01T00:00:00Z"));
      expect(() => assertBeforeTermDeadline(term, "normal-student-schedule-swap")).not.toThrow();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a forbidden status for blocked actions", () => {
    expect(new TermDeadlinePassedError("advising").status).toBe(403);
  });
});
