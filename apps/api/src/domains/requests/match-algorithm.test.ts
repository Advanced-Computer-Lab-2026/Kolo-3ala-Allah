import { describe, expect, it } from "vitest";
import {
  enumerateMarketplaceCycles,
  findMarketplaceCycles,
  selectDisjointCycles,
  type MatchAlgorithmNode,
} from "./match-algorithm.js";

function node(
  partial: Partial<MatchAlgorithmNode> &
    Pick<MatchAlgorithmNode, "requestId" | "currentGroup" | "desiredGroups">,
): MatchAlgorithmNode {
  return {
    createdAt: partial.createdAt ?? new Date("2026-01-01T00:00:00.000Z"),
    partitionKey: partial.partitionKey ?? "term|CS|5|CSEN501",
    ...partial,
  };
}

describe("findMarketplaceCycles", () => {
  it("detects a valid mutual two-person cycle", () => {
    const cycles = findMarketplaceCycles([
      node({
        requestId: "aaaaaaaaaaaaaaaaaaaaaaaa",
        currentGroup: "1",
        desiredGroups: ["2"],
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
      }),
      node({
        requestId: "bbbbbbbbbbbbbbbbbbbbbbbb",
        currentGroup: "2",
        desiredGroups: ["1"],
        createdAt: new Date("2026-01-01T11:00:00.000Z"),
      }),
    ]);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({
      matchType: "direct",
      participantRequestIds: ["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb"],
      destinationGroups: ["2", "1"],
    });
  });

  it("detects a valid three-person circular cycle", () => {
    const cycles = findMarketplaceCycles([
      node({ requestId: "a1", currentGroup: "1", desiredGroups: ["2"] }),
      node({ requestId: "b2", currentGroup: "2", desiredGroups: ["3"] }),
      node({ requestId: "c3", currentGroup: "3", desiredGroups: ["1"] }),
    ]);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.matchType).toBe("circular");
    expect(cycles[0]?.participantRequestIds).toHaveLength(3);
    expect(new Set(cycles[0]?.destinationGroups)).toEqual(new Set(["1", "2", "3"]));
  });

  it("supports multiple desired groups when selecting a mutual match", () => {
    const cycles = findMarketplaceCycles([
      node({
        requestId: "a1",
        currentGroup: "1",
        desiredGroups: ["3", "2"],
      }),
      node({
        requestId: "b2",
        currentGroup: "2",
        desiredGroups: ["1"],
      }),
    ]);
    expect(cycles).toEqual([
      expect.objectContaining({
        matchType: "direct",
        destinationGroups: ["2", "1"],
      }),
    ]);
  });

  it("returns no match when preferences are incompatible", () => {
    expect(
      findMarketplaceCycles([
        node({ requestId: "a1", currentGroup: "1", desiredGroups: ["2"] }),
        node({ requestId: "b2", currentGroup: "2", desiredGroups: ["3"] }),
      ]),
    ).toEqual([]);
  });

  it("ignores open chains that do not form a cycle", () => {
    expect(
      findMarketplaceCycles([
        node({ requestId: "a1", currentGroup: "1", desiredGroups: ["2"] }),
        node({ requestId: "b2", currentGroup: "2", desiredGroups: ["3"] }),
        node({ requestId: "c3", currentGroup: "3", desiredGroups: ["4"] }),
      ]),
    ).toEqual([]);
  });

  it("deduplicates equivalent rotations of the same three-cycle", () => {
    const cycles = findMarketplaceCycles([
      node({ requestId: "c3", currentGroup: "3", desiredGroups: ["1"] }),
      node({ requestId: "a1", currentGroup: "1", desiredGroups: ["2"] }),
      node({ requestId: "b2", currentGroup: "2", desiredGroups: ["3"] }),
    ]);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.candidateKey).toBe(["a1", "b2", "c3"].sort().join("|"));
  });

  it("excludes self-matching and same-group peers", () => {
    expect(
      findMarketplaceCycles([
        node({ requestId: "a1", currentGroup: "1", desiredGroups: ["1", "2"] }),
        node({ requestId: "a2", currentGroup: "1", desiredGroups: ["2"] }),
      ]),
    ).toEqual([]);
  });

  it("prefers direct cycles over three-way cycles and older requests", () => {
    const cycles = findMarketplaceCycles([
      node({
        requestId: "old-a",
        currentGroup: "1",
        desiredGroups: ["2"],
        createdAt: new Date("2026-01-01T08:00:00.000Z"),
      }),
      node({
        requestId: "old-b",
        currentGroup: "2",
        desiredGroups: ["1"],
        createdAt: new Date("2026-01-01T09:00:00.000Z"),
      }),
      // Younger competing direct cycle 1↔3.
      node({
        requestId: "c3",
        currentGroup: "3",
        desiredGroups: ["1"],
        createdAt: new Date("2026-01-01T11:00:00.000Z"),
      }),
      node({
        requestId: "d1b",
        currentGroup: "1",
        desiredGroups: ["3"],
        createdAt: new Date("2026-01-01T12:00:00.000Z"),
      }),
      // Three-way cycle using a later group-2 peer would lose to direct matches.
      node({
        requestId: "e2",
        currentGroup: "2",
        desiredGroups: ["3"],
        createdAt: new Date("2026-01-01T07:00:00.000Z"),
      }),
      node({
        requestId: "f3",
        currentGroup: "3",
        desiredGroups: ["4"],
        createdAt: new Date("2026-01-01T07:30:00.000Z"),
      }),
      node({
        requestId: "g4",
        currentGroup: "4",
        desiredGroups: ["2"],
        createdAt: new Date("2026-01-01T07:45:00.000Z"),
      }),
    ]);
    expect(cycles[0]?.matchType).toBe("direct");
    expect(cycles[0]?.participantRequestIds).toEqual(["old-a", "old-b"]);
    expect(cycles.some((cycle) => cycle.matchType === "circular")).toBe(true);
  });

  it("uses request-id tie-breaks deterministically for equal timestamps", () => {
    const stamp = new Date("2026-01-01T12:00:00.000Z");
    const cycles = findMarketplaceCycles([
      node({
        requestId: "req-b",
        currentGroup: "2",
        desiredGroups: ["1"],
        createdAt: stamp,
      }),
      node({
        requestId: "req-a",
        currentGroup: "1",
        desiredGroups: ["2"],
        createdAt: stamp,
      }),
      node({
        requestId: "req-c",
        currentGroup: "3",
        desiredGroups: ["4"],
        createdAt: stamp,
      }),
      node({
        requestId: "req-d",
        currentGroup: "4",
        desiredGroups: ["3"],
        createdAt: stamp,
      }),
    ]);
    expect(cycles.map((cycle) => cycle.candidateKey)).toEqual([
      ["req-a", "req-b"].sort().join("|"),
      ["req-c", "req-d"].sort().join("|"),
    ]);
  });

  it("does not match across partition boundaries", () => {
    expect(
      findMarketplaceCycles([
        node({
          requestId: "a1",
          currentGroup: "1",
          desiredGroups: ["2"],
          partitionKey: "term|CS|5|A",
        }),
        node({
          requestId: "b2",
          currentGroup: "2",
          desiredGroups: ["1"],
          partitionKey: "term|CS|5|B",
        }),
      ]),
    ).toEqual([]);
  });

  it("keeps late matches discoverable in partitions larger than one batch", () => {
    // 1,200 unmatched requests (group 1 wants group 2, nobody holds group 2),
    // sorted before the matching pair, so the pair sits well past the first 500 nodes.
    const filler = Array.from({ length: 1_200 }, (_, index) =>
      node({
        requestId: `fill-${index.toString().padStart(4, "0")}`,
        currentGroup: "1",
        desiredGroups: ["2"],
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
      }),
    );
    const lateA = node({
      requestId: "late-a",
      currentGroup: "8",
      desiredGroups: ["9"],
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    const lateB = node({
      requestId: "late-b",
      currentGroup: "9",
      desiredGroups: ["8"],
      createdAt: new Date("2026-02-01T00:00:01.000Z"),
    });
    // Input order is deliberately not creation order.
    const cycles = findMarketplaceCycles([lateB, ...filler, lateA]);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.participantRequestIds).toEqual(["late-a", "late-b"]);
  });

  it("finds a direct cycle whose participants are hundreds of positions apart", () => {
    const early = node({
      requestId: "early-a",
      currentGroup: "1",
      desiredGroups: ["2"],
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const filler = Array.from({ length: 800 }, (_, index) =>
      node({
        requestId: `mid-${index.toString().padStart(4, "0")}`,
        currentGroup: "9",
        desiredGroups: ["8"],
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index + 1)),
      }),
    );
    const late = node({
      requestId: "late-b",
      currentGroup: "2",
      desiredGroups: ["1"],
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
    });
    const cycles = findMarketplaceCycles([late, ...filler, early]);
    expect(cycles.map((cycle) => cycle.candidateKey)).toEqual(["early-a|late-b"]);
  });

  it("finds a three-student cycle spread across distant partition positions", () => {
    const a = node({
      requestId: "circ-a",
      currentGroup: "1",
      desiredGroups: ["2"],
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const fillerFront = Array.from({ length: 400 }, (_, index) =>
      node({
        requestId: `f-${index.toString().padStart(3, "0")}`,
        currentGroup: "8",
        desiredGroups: ["9"],
        createdAt: new Date(Date.UTC(2026, 0, 1, 1, 0, index)),
      }),
    );
    const b = node({
      requestId: "circ-b",
      currentGroup: "2",
      desiredGroups: ["3"],
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    const fillerBack = Array.from({ length: 400 }, (_, index) =>
      node({
        requestId: `b-${index.toString().padStart(3, "0")}`,
        currentGroup: "7",
        desiredGroups: ["6"],
        createdAt: new Date(Date.UTC(2026, 2, 1, 0, 0, index)),
      }),
    );
    const c = node({
      requestId: "circ-c",
      currentGroup: "3",
      desiredGroups: ["1"],
      createdAt: new Date("2026-04-01T00:00:00.000Z"),
    });
    const cycles = findMarketplaceCycles([c, ...fillerBack, a, ...fillerFront, b]);
    expect(cycles.some((cycle) => cycle.matchType === "circular")).toBe(true);
    expect(cycles.find((cycle) => cycle.matchType === "circular")?.candidateKey).toBe(
      ["circ-a", "circ-b", "circ-c"].sort().join("|"),
    );
  });

  it("matches beginning and end of a 1000+ partition and stays deterministic under reorder", () => {
    const first = node({
      requestId: "end-a",
      currentGroup: "1",
      desiredGroups: ["2"],
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const filler = Array.from({ length: 1_050 }, (_, index) =>
      node({
        requestId: `gap-${index.toString().padStart(4, "0")}`,
        currentGroup: "5",
        desiredGroups: ["6"],
        createdAt: new Date(Date.UTC(2026, 0, 2, 0, 0, index)),
      }),
    );
    const last = node({
      requestId: "end-b",
      currentGroup: "2",
      desiredGroups: ["1"],
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
    });
    const forward = findMarketplaceCycles([first, ...filler, last]);
    const reversed = findMarketplaceCycles([last, ...filler.slice().reverse(), first]);
    expect(forward.map((cycle) => cycle.candidateKey)).toEqual(["end-a|end-b"]);
    expect(reversed.map((cycle) => cycle.candidateKey)).toEqual(forward.map((c) => c.candidateKey));
  });

  it("bounds dense few-group graphs while still returning valid directs", () => {
    // 120 students across 3 groups, each desiring the other two — dense but group-indexed.
    const nodes = Array.from({ length: 120 }, (_, index) => {
      const group = String((index % 3) + 1);
      const desires = ["1", "2", "3"].filter((value) => value !== group);
      return node({
        requestId: `dense-${index.toString().padStart(3, "0")}`,
        currentGroup: group,
        desiredGroups: desires,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
      });
    });
    const started = Date.now();
    const cycles = findMarketplaceCycles(nodes);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(cycles.length).toBeGreaterThan(0);
    expect(cycles[0]?.matchType).toBe("direct");
  });

  it("returns overlapping candidates; callers select disjoint proposals (H05 contract)", () => {
    const candidates = findMarketplaceCycles([
      node({ requestId: "a", currentGroup: "1", desiredGroups: ["2", "3"] }),
      node({ requestId: "b", currentGroup: "2", desiredGroups: ["1"] }),
      node({ requestId: "c", currentGroup: "3", desiredGroups: ["1"] }),
    ]);
    // Both a↔b and a↔c are valid; neither is discarded before suppression/reservation.
    expect(candidates.map((cycle) => cycle.candidateKey).sort()).toEqual(["a|b", "a|c"]);
    expect(candidates.every((cycle) => cycle.participantRequestIds.includes("a"))).toBe(true);
  });

  it("selectDisjointCycles prevents a participant appearing in multiple proposals", () => {
    const candidates = enumerateMarketplaceCycles([
      node({ requestId: "a", currentGroup: "1", desiredGroups: ["2", "3"] }),
      node({ requestId: "b", currentGroup: "2", desiredGroups: ["1"] }),
      node({ requestId: "c", currentGroup: "3", desiredGroups: ["1"] }),
    ]);
    expect(candidates).toHaveLength(2);
    const selected = selectDisjointCycles(candidates);
    expect(selected).toHaveLength(1);
    const used = selected.flatMap((cycle) => cycle.participantRequestIds);
    expect(new Set(used).size).toBe(used.length);
  });

  it("falls back to the alternative when the preferred candidate is suppressed", () => {
    const candidates = enumerateMarketplaceCycles([
      node({
        requestId: "a",
        currentGroup: "1",
        desiredGroups: ["2", "3"],
        createdAt: new Date("2026-01-01T08:00:00.000Z"),
      }),
      node({
        requestId: "b",
        currentGroup: "2",
        desiredGroups: ["1"],
        createdAt: new Date("2026-01-01T09:00:00.000Z"),
      }),
      node({
        requestId: "c",
        currentGroup: "3",
        desiredGroups: ["1"],
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
      }),
    ]);
    expect(candidates[0]?.candidateKey).toBe("a|b");
    // Caller skips the suppressed a|b without reserving anyone, then proposes a|c.
    const suppressed = new Set(["a|b"]);
    const proposed = selectDisjointCycles(
      candidates.filter((candidate) => !suppressed.has(candidate.candidateKey)),
    );
    expect(proposed.map((cycle) => cycle.candidateKey)).toEqual(["a|c"]);
  });
});
