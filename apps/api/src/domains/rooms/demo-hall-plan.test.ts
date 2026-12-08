import { expect, it } from "vitest";
import { buildDemoHallPlan, type DemoHallInventory } from "./demo-hall-plan.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
const lecture = (
  slotId: string,
  startTime = "08:00",
  endTime = "09:00",
  capacity = 40,
  day = 1,
) => ({
  offeringId: "fictional-offering",
  academicTermId: "fictional-term",
  courseCode: "DEMO 1",
  slotId,
  startTime,
  endTime,
  capacity,
  day,
});
const existing = (extra: Partial<DemoHallInventory> = {}): DemoHallInventory => ({
  code: "H1",
  capacity: 40,
  locationType: "lecture-hall",
  seedTag: demoSeedTag,
  active: true,
  aliases: ["H1"],
  aliasKeys: ["h1"],
  openingHours: [{ day: 1, startTime: "08:00", endTime: "18:00" }],
  ...extra,
});
it("sizes simultaneous lectures separately, shares adjacent slots and derives fictional capacity/hours", () => {
  const input = [
    lecture("a"),
    lecture("b", "08:30", "09:30", 60),
    lecture("c", "09:00", "10:00", 80),
  ];
  const before = structuredClone(input);
  const plan = buildDemoHallPlan(input, []);
  expect(plan.newHalls).toEqual([
    { code: "H1", capacity: 80, openingHours: [{ day: 1, startTime: "08:00", endTime: "10:00" }] },
    { code: "H2", capacity: 60, openingHours: [{ day: 1, startTime: "08:30", endTime: "09:30" }] },
  ]);
  expect(plan.plannedLocations.map((item) => item.hallCode)).toEqual(["H1", "H1", "H2"]);
  expect(input).toEqual(before);
  expect(plan.assignmentsApplied).toBe(false);
});
it("uses numeric hall order and reserves codes claimed by unrelated names or aliases", () => {
  const halls = [
    existing({ code: "H10", aliases: ["H10"], aliasKeys: ["h10"] }),
    existing({ code: "H2", aliases: ["H2"], aliasKeys: ["h2"] }),
  ];
  expect(buildDemoHallPlan([lecture("a")], halls).plannedLocations[0]?.hallCode).toBe("H2");
  const foreign = existing({
    code: "Foreign room",
    aliases: [" H1 ", "H2"],
    aliasKeys: ["h1", "h2"],
    seedTag: null,
    locationType: "room",
  });
  expect(buildDemoHallPlan([lecture("a")], [foreign]).newHalls[0]?.code).toBe("H3");
});
it("does not change or rely on archived, undersized or closed-hours existing halls", () => {
  for (const hall of [
    existing({ active: false }),
    existing({ capacity: 20 }),
    existing({ openingHours: [] }),
  ]) {
    const before = structuredClone(hall);
    expect(buildDemoHallPlan([lecture("a")], [hall]).newHalls[0]?.code).toBe("H2");
    expect(hall).toEqual(before);
  }
});
it("is stable across input order and conservatively sizes simultaneous terms", () => {
  const lessons = [lecture("a"), { ...lecture("b"), academicTermId: "another-term" }];
  expect(buildDemoHallPlan(lessons, [])).toEqual(buildDemoHallPlan([...lessons].reverse(), []));
  expect(buildDemoHallPlan(lessons, []).newHalls).toHaveLength(2);
  expect(buildDemoHallPlan([], []).newHalls).toEqual([]);
});
it.each([0, NaN, 10001])(
  "rejects unsupported capacity %s instead of inventing an inventory",
  (capacity) => {
    expect(() => buildDemoHallPlan([lecture("a", "08:00", "09:00", capacity)], [])).toThrow(
      "Invalid demo lecture requirement",
    );
  },
);
