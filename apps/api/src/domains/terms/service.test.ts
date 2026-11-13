import { describe, expect, it, vi } from "vitest";
import { AcademicTerm } from "./model.js";
import {
  academicTermPrecedes,
  assertBeforeTermDeadline,
  createTermService,
  DuplicateTermError,
  InvalidTermError,
  isBeforeTermDeadline,
  TermChangedError,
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

type Stored = {
  _id: unknown;
  name: string;
  academicYear: string;
  season: string;
  startsAt: Date;
  endsAt: Date;
  teachingStartsAt: Date;
  teachingEndsAt: Date;
  advisingDeadline: Date;
  swapDeadline: Date;
  updatedAt?: Date;
};
function memoryTerms(...seed: CreateTermInput[]) {
  const docs = new Map<string, Stored>();
  for (const term of seed) {
    const doc = new AcademicTerm({ ...term, updatedAt: new Date("2027-01-01T00:00:00Z") });
    docs.set(doc.id, doc.toObject() as Stored);
  }
  const model = {
    find: () => ({
      sort: () => ({
        lean: async () =>
          [...docs.values()].sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime()),
      }),
    }),
    findById: (id: string) => ({ lean: async () => docs.get(id) ?? null }),
    findOneAndUpdate: (
      filter: { _id: string; updatedAt?: Date },
      update: { $set: Partial<Stored> },
    ) => ({
      lean: async () => {
        const current = docs.get(filter._id);
        if (!current || current.updatedAt?.getTime() !== filter.updatedAt?.getTime()) return null;
        const next = {
          ...current,
          ...update.$set,
          updatedAt: new Date(current.updatedAt!.getTime() + 1),
        };
        for (const [id, other] of docs)
          if (
            id !== filter._id &&
            other.academicYear === next.academicYear &&
            other.season === next.season
          )
            throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
        docs.set(filter._id, next);
        return next;
      },
    }),
  };
  return { docs, service: createTermService(model as never), ids: [...docs.keys()] };
}

describe("updateTerm", () => {
  const changes = {
    name: "Winter 2027 (revised)",
    startsAt: "2027-09-12T00:00:00+03:00",
    endsAt: "2028-02-08T00:00:00+02:00",
    teachingStartsAt: "2027-09-19T00:00:00+03:00",
    teachingEndsAt: "2028-01-22T00:00:00+02:00",
    advisingDeadline: "2027-10-22T23:59:59+03:00",
    swapDeadline: "2027-10-17T23:59:59+03:00",
  };

  it("persists every updated date on the existing term", async () => {
    const { docs, service, ids } = memoryTerms(input);
    const term = await service.updateTerm(ids[0]!, changes);
    expect(term?.id).toBe(ids[0]);
    expect(docs.size).toBe(1);
    const stored = docs.get(ids[0]!)!;
    for (const field of [
      "startsAt",
      "endsAt",
      "teachingStartsAt",
      "teachingEndsAt",
      "advisingDeadline",
      "swapDeadline",
    ] as const) {
      expect(stored[field]).toEqual(new Date(changes[field]));
      expect(term?.[field]).toBe(new Date(changes[field]).toISOString());
    }
    expect(stored).toMatchObject({ name: changes.name, academicYear: "2027/2028" });
  });

  it("merges a partial update with stored values before saving", async () => {
    const { docs, service, ids } = memoryTerms(input);
    await service.updateTerm(ids[0]!, { swapDeadline: "2027-10-11T23:59:59+03:00" });
    expect(docs.get(ids[0]!)).toMatchObject({
      swapDeadline: new Date("2027-10-11T20:59:59Z"),
      advisingDeadline: new Date(input.advisingDeadline),
      startsAt: new Date(input.startsAt),
      name: input.name,
    });
  });

  it.each([
    [{ startsAt: "2028-03-01T00:00:00Z" }, "The term must start before it ends."],
    [{ endsAt: "2027-09-01T00:00:00Z" }, "The term must start before it ends."],
    [{ teachingStartsAt: "2028-01-20T00:00:00Z" }, "Teaching must start before it ends."],
    [{ teachingEndsAt: "2028-03-01T00:00:00Z" }, "Teaching dates must fall within the term."],
  ])("validates the final merged term %o", async (partial, message) => {
    const { docs, service, ids } = memoryTerms(input);
    const before = docs.get(ids[0]!);
    await expect(service.updateTerm(ids[0]!, partial)).rejects.toThrow(
      new InvalidTermError(message),
    );
    expect(docs.get(ids[0]!)).toBe(before);
  });

  it("returns null for a missing or malformed term identifier", async () => {
    const { service } = memoryTerms(input);
    await expect(service.updateTerm("c31000000000000000000999", changes)).resolves.toBeNull();
    await expect(service.updateTerm("bad", changes)).resolves.toBeNull();
  });

  it("rejects moving a term onto another term's academic year and season", async () => {
    const { docs, service, ids } = memoryTerms(input, {
      ...input,
      name: "Spring 2028",
      season: "spring",
    });
    const spring = ids[1]!;
    await expect(service.updateTerm(spring, { season: "winter" })).rejects.toBeInstanceOf(
      DuplicateTermError,
    );
    expect(docs.get(spring)?.season).toBe("spring");
  });

  it("refuses to overwrite a term that changed after it was read", async () => {
    const { docs, ids } = memoryTerms(input);
    const id = ids[0]!;
    const stale = docs.get(id)!;
    const model = {
      findById: () => ({ lean: async () => stale }),
      findOneAndUpdate: () => ({ lean: async () => null }),
    };
    await expect(
      createTermService(model as never).updateTerm(id, { name: "Late edit" }),
    ).rejects.toBeInstanceOf(TermChangedError);
  });

  it("lists stored terms newest first", async () => {
    const { service } = memoryTerms(input, {
      ...input,
      name: "Spring 2028",
      season: "spring",
      startsAt: "2028-02-10T00:00:00+02:00",
      endsAt: "2028-06-30T00:00:00+03:00",
      teachingStartsAt: "2028-02-17T00:00:00+02:00",
      teachingEndsAt: "2028-06-15T00:00:00+03:00",
    });
    expect((await service.listTerms()).map((term) => term.name)).toEqual([
      "Spring 2028",
      "Winter 2027",
    ]);
  });

  it("makes the deadline policy use the updated deadlines", async () => {
    const { docs, service, ids } = memoryTerms(input);
    const id = ids[0]!;
    const afterOriginalAdvising = new Date("2027-10-18T12:00:00Z");
    const afterOriginalSwap = new Date("2027-10-13T12:00:00Z");
    expect(isBeforeTermDeadline(docs.get(id)!, "advising", afterOriginalAdvising)).toBe(false);
    expect(
      isBeforeTermDeadline(docs.get(id)!, "normal-student-schedule-swap", afterOriginalSwap),
    ).toBe(false);

    await service.updateTerm(id, {
      advisingDeadline: changes.advisingDeadline,
      swapDeadline: changes.swapDeadline,
    });
    const updated = docs.get(id)!;
    expect(isBeforeTermDeadline(updated, "advising", afterOriginalAdvising)).toBe(true);
    expect(isBeforeTermDeadline(updated, "normal-student-schedule-swap", afterOriginalSwap)).toBe(
      true,
    );
    expect(() =>
      assertBeforeTermDeadline(updated, "advising", new Date("2027-10-22T21:00:00Z")),
    ).toThrow(new TermDeadlinePassedError("advising"));
    expect(() =>
      assertBeforeTermDeadline(
        updated,
        "normal-student-schedule-swap",
        new Date("2027-10-17T21:00:00Z"),
      ),
    ).toThrow(new TermDeadlinePassedError("normal-student-schedule-swap"));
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

describe("academicTermPrecedes", () => {
  const term = (id: string, startsAt: string) => ({
    _id: { toString: () => id },
    startsAt: new Date(startsAt),
  });

  it("treats an earlier startsAt on a different term as previous", () => {
    expect(
      academicTermPrecedes(
        term("source", "2025-09-01T00:00:00Z"),
        term("target", "2026-02-01T00:00:00Z"),
      ),
    ).toBe(true);
  });

  it("rejects the same term and a source that does not start earlier", () => {
    const shared = term("same", "2026-02-01T00:00:00Z");
    expect(academicTermPrecedes(shared, shared)).toBe(false);
    expect(
      academicTermPrecedes(
        term("later", "2026-09-01T00:00:00Z"),
        term("earlier", "2026-02-01T00:00:00Z"),
      ),
    ).toBe(false);
    expect(
      academicTermPrecedes(
        term("equal-a", "2026-02-01T00:00:00Z"),
        term("equal-b", "2026-02-01T00:00:00Z"),
      ),
    ).toBe(false);
  });
});
