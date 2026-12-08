import { describe, expect, it } from "vitest";
import { searchAdvisingTimetable } from "./timetable-builder-search.js";
import type { CalendarOffering } from "./validation.js";

function group(
  id: string,
  groupNumber: string,
  day: number,
  overrides: Partial<CalendarOffering["slots"][number]> = {},
) {
  return {
    id,
    groupNumber,
    day,
    component: "tutorial",
    sessionNumber: 1,
    room: "Cairo Lab",
    startTime: "10:00",
    endTime: "12:00",
    maximumCapacity: 2,
    assignedStudentCount: 0,
    ...overrides,
  };
}

const base = {
  assignments: [
    { courseCode: "CSEN 301", offeringRevision: 1, slotIds: ["current"] },
    { courseCode: "CSEN 302", offeringRevision: 1, slotIds: [] },
  ],
  courses: [
    { code: "CSEN 301", name: "Networks", requiredSessions: { lecture: 0, tutorial: 1, lab: 0 } },
    { code: "CSEN 302", name: "Databases", requiredSessions: { lecture: 0, tutorial: 1, lab: 0 } },
  ],
  offerings: [
    {
      academicTermId: "term",
      offeringId: "networks",
      courseCode: "CSEN 301",
      published: true,
      revision: 1,
      slots: [
        group("current", "1", 2, { assignedStudentCount: 2 }),
        group("wed", "2", 3),
        group("thu", "3", 4),
      ],
    },
    {
      academicTermId: "term",
      offeringId: "databases",
      courseCode: "CSEN 302",
      published: true,
      revision: 1,
      slots: [group("database", "1", 2)],
    },
  ],
};

describe("advising timetable search", () => {
  it("moves only the blocking group and ranks equally disruptive fixes using saved priority", () => {
    const result = searchAdvisingTimetable({
      ...base,
      preferences: [
        { kind: "day-off", day: 3 },
        { kind: "group", offeringId: "networks", component: "tutorial", groupNumber: "2" },
      ],
    });
    expect(result.assignments?.map(({ slotIds }) => slotIds)).toEqual([["thu"], ["database"]]);
    expect(result.preferences).toEqual([
      { label: "Wednesday off", met: true },
      { label: "CSEN 301 tutorial group 2", met: false },
    ]);
  });

  it("keeps an existing seat in a full group when the timetable can stay intact", () => {
    const result = searchAdvisingTimetable({
      ...base,
      offerings: [
        base.offerings[0]!,
        { ...base.offerings[1]!, slots: [group("database", "1", 5)] },
      ],
      preferences: [{ kind: "day-off", day: 2 }],
    });
    expect(result.assignments?.[0]?.slotIds).toEqual(["current"]);
    expect(result.preferences?.[0]?.met).toBe(false);
  });

  it("keeps all meetings of a component in one group and rejects incomplete or full groups", () => {
    const result = searchAdvisingTimetable({
      assignments: [base.assignments[1]!],
      courses: [
        {
          code: "CSEN 302",
          name: "Databases",
          requiredSessions: { lecture: 0, tutorial: 2, lab: 0 },
        },
      ],
      offerings: [
        {
          ...base.offerings[1]!,
          slots: [
            group("single", "1", 1),
            group("full-a", "2", 1),
            group("full-b", "2", 2, { sessionNumber: 2, assignedStudentCount: 2 }),
            group("available-a", "3", 0),
            group("available-b", "3", 0, {
              sessionNumber: 2,
              startTime: "12:00",
              endTime: "14:00",
            }),
          ],
        },
      ],
      preferences: [],
    });
    expect(result.assignments?.[0]?.slotIds).toEqual(["available-a", "available-b"]);
  });

  it("reports a concrete clash and distinguishes search limits from infeasibility", () => {
    const input = {
      ...base,
      courses: [
        { ...base.courses[0]!, requiredSessions: { lecture: 1, tutorial: 0, lab: 0 } },
        base.courses[1]!,
      ],
      offerings: [
        { ...base.offerings[0]!, slots: [group("current", "1", 2, { component: "lecture" })] },
        base.offerings[1]!,
      ],
      preferences: [],
    };
    expect(searchAdvisingTimetable(input)).toMatchObject({
      assignments: null,
      limited: false,
      issues: [
        "CSEN 302 Databases (tutorial): available groups clash with CSEN 301 Networks (lecture).",
      ],
    });
    expect(searchAdvisingTimetable({ ...input, searchLimit: 1 })).toMatchObject({
      assignments: null,
      limited: true,
    });
  });

  it("names each course that rules out a different group", () => {
    const [networks, databases] = base.offerings;
    const result = searchAdvisingTimetable({
      assignments: [
        ...base.assignments,
        { courseCode: "CSEN 303", offeringRevision: 1, slotIds: [] },
      ],
      courses: [
        ...base.courses,
        {
          code: "CSEN 303",
          name: "Algorithms",
          requiredSessions: { lecture: 0, tutorial: 1, lab: 0 },
        },
      ],
      offerings: [
        { ...networks!, slots: [group("current", "1", 2)] },
        { ...databases!, slots: [group("database", "1", 3)] },
        {
          ...databases!,
          offeringId: "algorithms",
          courseCode: "CSEN 303",
          slots: [group("algorithms-tue", "1", 2), group("algorithms-wed", "2", 3)],
        },
      ],
      preferences: [],
    });
    expect(result.issues).toEqual([
      "CSEN 303 Algorithms (tutorial): available groups clash with CSEN 301 Networks (tutorial) and CSEN 302 Databases (tutorial).",
    ]);
  });
});
