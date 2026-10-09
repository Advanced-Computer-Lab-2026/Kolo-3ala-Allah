import type { ClientSession } from "mongoose";
import { describe, expect, it, vi } from "vitest";
import {
  createStandardTemplateUpdater,
  type StandardScheduleTemplateUpdate,
  type StandardScheduleTemplateView,
} from "./standard-template-service.js";

const updatedAt = new Date("2026-10-09T10:00:00.000Z");
const assignment = {
  courseCode: "CSEN 601",
  offeringRevision: 3,
  slotIds: ["lecture-1-1", "lecture-1-2", "tutorial-1-1"],
};
const key = { academicTermId: "term-1", major: "CS", semester: 6, groupNumber: "2" };
const update: StandardScheduleTemplateUpdate = {
  ...key,
  expectedUpdatedAt: updatedAt.toISOString(),
  assignments: [assignment],
};
const template = {
  ...key,
  _id: { toString: () => "template-1" },
  published: true,
  updatedAt,
  assignments: [assignment],
};
const slot = {
  id: "lecture-1-1",
  component: "lecture",
  groupNumber: "1",
  sessionNumber: 1,
  day: 0,
  startTime: "08:30",
  endTime: "10:00",
  room: "C1",
  maximumCapacity: 100,
  assignedStudentCount: 10,
};
const offering = {
  academicTermId: key.academicTermId,
  courseCode: assignment.courseCode,
  published: true,
  revision: 3,
  eligibleGroups: [{ major: "CS", semester: 6 }],
  slots: [
    slot,
    { ...slot, id: "lecture-1-2", sessionNumber: 2, day: 1 },
    { ...slot, id: "tutorial-1-1", component: "tutorial", day: 2 },
  ],
};
const course = {
  code: assignment.courseCode,
  name: "Computer System Architecture",
  requiredSessions: { lecture: 2, tutorial: 1, lab: 0 },
};

function harness() {
  const session = {} as ClientSession;
  const deps = {
    transaction: vi.fn(
      async (
        _term: string,
        operation: (s: ClientSession) => Promise<StandardScheduleTemplateView | null>,
      ) => operation(session),
    ),
    find: vi.fn(async () => template as typeof template | null),
    save: vi.fn(
      async () =>
        ({ ...template, updatedAt: new Date("2026-10-09T11:00:00.000Z") }) as
          | typeof template
          | null,
    ),
    courses: vi.fn(async () => [course]),
    offerings: vi.fn(async () => [structuredClone(offering)]),
  };
  return { deps, session, run: createStandardTemplateUpdater(deps) };
}

describe("standard template academic validation and atomic updates", () => {
  it("validates and updates the exact key in one offering transaction; preserves publication", async () => {
    const { deps, session, run } = harness();
    const result = await run(update);
    expect(result).toEqual({
      ...key,
      id: "template-1",
      published: true,
      assignments: update.assignments,
      updatedAt: "2026-10-09T11:00:00.000Z",
    });
    expect(deps.transaction).toHaveBeenCalledWith(key.academicTermId, expect.any(Function));
    expect(deps.find).toHaveBeenCalledWith(key, session);
    expect(deps.courses).toHaveBeenCalledWith([assignment.courseCode], session);
    expect(deps.offerings).toHaveBeenCalledWith(
      key.academicTermId,
      [assignment.courseCode],
      session,
    );
    expect(deps.save).toHaveBeenCalledWith(key, update, session);
  });

  it("does not upsert a missing template", async () => {
    const { deps, run } = harness();
    deps.find.mockResolvedValue(null);
    expect(await run(update)).toBeNull();
    expect(deps.save).not.toHaveBeenCalled();
  });

  it("compares snapshot UTC instants regardless of optional millisecond precision", async () => {
    const { deps, run } = harness();
    await expect(
      run({ ...update, expectedUpdatedAt: "2026-10-09T10:00:00Z" }),
    ).resolves.toMatchObject({ id: "template-1" });
    expect(deps.save).toHaveBeenCalledOnce();
  });

  it("rejects an already changed template before academic reads or writes", async () => {
    const { deps, run } = harness();
    await expect(
      run({ ...update, expectedUpdatedAt: "2026-10-08T10:00:00.000Z" }),
    ).rejects.toMatchObject({ status: 409 });
    expect(deps.courses).not.toHaveBeenCalled();
    expect(deps.save).not.toHaveBeenCalled();
  });

  it("rejects a conditional write that loses its template snapshot", async () => {
    const { deps, run } = harness();
    deps.save.mockResolvedValue(null);
    await expect(run(update)).rejects.toMatchObject({ status: 409 });
  });

  it.each([
    ["no courses", []],
    ["duplicate course", [assignment, assignment]],
    ["missing session", [{ ...assignment, slotIds: ["lecture-1-1", "tutorial-1-1"] }]],
    ["unknown slot", [{ ...assignment, slotIds: [...assignment.slotIds, "unknown"] }]],
    ["duplicate slot", [{ ...assignment, slotIds: [...assignment.slotIds, "lecture-1-1"] }]],
    ["stale offering revision", [{ ...assignment, offeringRevision: 2 }]],
  ])("rejects %s without writing", async (_name, assignments) => {
    const { deps, run } = harness();
    await expect(
      run({ ...update, assignments: assignments as typeof update.assignments }),
    ).rejects.toMatchObject({ status: 400 });
    expect(deps.save).not.toHaveBeenCalled();
  });

  it.each([
    "unpublished",
    "wrong term",
    "wrong major",
    "wrong semester",
    "clash",
    "mixed component groups",
    "missing offering",
    "missing catalogue course",
  ])("rejects %s offerings", async (kind) => {
    const { deps, run } = harness();
    const changed = structuredClone(offering);
    if (kind === "unpublished") changed.published = false;
    if (kind === "wrong term") changed.academicTermId = "term-2";
    if (kind === "wrong major") changed.eligibleGroups = [{ major: "DMET", semester: 6 }];
    if (kind === "wrong semester") changed.eligibleGroups = [{ major: "CS", semester: 4 }];
    if (kind === "clash") changed.slots[1]!.day = changed.slots[0]!.day;
    if (kind === "mixed component groups") changed.slots[1]!.groupNumber = "2";
    deps.offerings.mockResolvedValue(kind === "missing offering" ? [] : [changed]);
    if (kind === "missing catalogue course") deps.courses.mockResolvedValue([]);
    await expect(run(update)).rejects.toMatchObject({ status: 400 });
    expect(deps.save).not.toHaveBeenCalled();
  });
});
