import { afterEach, expect, it, vi } from "vitest";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { cleanDemoRoomLabel } from "../../infrastructure/demo-room-labels.js";
import { provisionDemoOfferings } from "./demo-offerings.js";
const mocks = vi.hoisted(() => ({ update: vi.fn(), courses: vi.fn() }));
vi.mock("./model.js", () => ({
  CourseOffering: {
    init: async () => {},
    updateOne: mocks.update,
    find: () => ({ lean: async () => [] }),
  },
}));
vi.mock("../courses/service.js", () => ({ getCoursesByCodes: mocks.courses }));
afterEach(() => {
  vi.clearAllMocks();
});

it("generates clean physical locations while retaining all three groups and lesson identities", async () => {
  mocks.courses.mockResolvedValue([
    {
      code: "MATH 501",
      seedTag: demoSeedTag,
      majors: ["CS"],
      requiredSessions: { lecture: 1, tutorial: 1, lab: 1 },
    },
  ]);
  mocks.update.mockResolvedValue({ matchedCount: 1 });
  await provisionDemoOfferings("create", "fictional-term");
  const insert = mocks.update.mock.calls[0]![1].$setOnInsert;
  expect(insert.slots).toHaveLength(9);
  for (const component of ["lecture", "tutorial", "lab"]) {
    const slots = insert.slots.filter(
      (slot: { component: string }) => slot.component === component,
    );
    expect(slots.map((slot: { id: string }) => slot.id)).toEqual([
      `${component}-1-1`,
      `${component}-2-1`,
      `${component}-3-1`,
    ]);
    expect(slots.map((slot: { groupNumber: string }) => slot.groupNumber)).toEqual(["1", "2", "3"]);
    expect(slots.map((slot: { day: number }) => slot.day)).toEqual([6, 1, 3]);
    expect(slots.map((slot: { room: string }) => slot.room)).toEqual(
      Array(3).fill(component === "lab" ? "Lab 1" : "C1.101"),
    );
    for (const slot of slots)
      expect(slot).toMatchObject({
        maximumCapacity: 40,
        assignedStudentCount: 0,
        sessionNumber: 1,
        startTime: slots[0].startTime,
        endTime: slots[0].endTime,
      });
  }
  expect(JSON.stringify(mocks.update.mock.calls)).not.toMatch(/\(G\d+\)/);
});
it.each([
  ["C1.101 (G2)", "C1.101"],
  [" Demo C1.101 (g3) ", "Classroom C1.101"],
  ["Demo Lab 4", "Computing Lab 4"],
  ["C1.101(G12)", "C1.101"],
  ["Lab 1 (G2)", "Lab 1"],
  ["C1.101 (G2) (G3)", "C1.101"],
  ["C1.101", "C1.101"],
  ["Room (Gym)", "Room (Gym)"],
  ["Room (G2) annex", "Room (G2) annex"],
  ["Room (G2A)", "Room (G2A)"],
  ["H1", "H1"],
])("prepares only trailing numeric group annotations: %s", (before, after) => {
  expect(cleanDemoRoomLabel(before)).toBe(after);
  expect(cleanDemoRoomLabel(cleanDemoRoomLabel(before))).toBe(after);
});
