import { describe, expect, it } from "vitest";
import { offeringFormToBody, offeringToForm } from "./offering-edit";
import type { OfferingDetail } from "./queries";

const offering = (): OfferingDetail => ({
  id: "c31000000000000000000023",
  academicTermId: "c31000000000000000000001",
  academicTerm: {
    id: "c31000000000000000000001",
    name: "Winter 2026",
    academicYear: "2025/2026",
    season: "winter",
  },
  course: {
    code: "CSEN 501",
    name: "Computer Networks",
    creditHours: 4,
    courseType: "core",
    faculty: "MET",
  },
  revision: 2,
  published: true,
  slotCount: 2,
  maximumCapacity: 80,
  assignedStudentCount: 35,
  remainingCapacity: 45,
  instructors: ["Dr. Networks"],
  eligibleGroups: [{ major: "CS", semester: 5 }],
  slots: [
    {
      id: "lecture-1-1",
      component: "lecture",
      groupNumber: "1",
      sessionNumber: 1,
      day: 0,
      startTime: "08:30",
      endTime: "10:30",
      room: "C1.101",
      instructor: "Dr. Networks",
      maximumCapacity: 40,
      assignedStudentCount: 15,
      remainingCapacity: 25,
    },
    {
      id: "tutorial-1-1",
      component: "tutorial",
      groupNumber: "1",
      sessionNumber: 1,
      day: 2,
      startTime: "10:45",
      endTime: "12:45",
      room: "C1.102",
      instructor: null,
      maximumCapacity: 40,
      assignedStudentCount: 20,
      remainingCapacity: 20,
    },
  ],
});

describe("offering edit form conversion", () => {
  it("returns no patch body when the administrator saves without changes", () => {
    const detail = offering();

    expect(offeringFormToBody(offeringToForm(detail), detail)).toEqual({ body: null });
  });

  it("sends only changed offering fields and leaves untouched slots out of the patch", () => {
    const detail = offering();
    const values = {
      ...offeringToForm(detail),
      instructors: "Dr. Networks\nDr. Routing",
    };

    expect(offeringFormToBody(values, detail)).toEqual({
      body: { instructors: ["Dr. Networks", "Dr. Routing"], expectedRevision: 2 },
    });
  });

  it("includes slots only when a slot field changes", () => {
    const detail = offering();
    const values = offeringToForm(detail);
    values.slots[0] = { ...values.slots[0]!, room: "C1.201" };

    expect(offeringFormToBody(values, detail)).toEqual({
      body: {
        expectedRevision: 2,
        slots: [
          {
            id: "lecture-1-1",
            component: "lecture",
            groupNumber: "1",
            sessionNumber: 1,
            day: 0,
            startTime: "08:30",
            endTime: "10:30",
            room: "C1.201",
            instructor: "Dr. Networks",
            maximumCapacity: 40,
          },
          {
            id: "tutorial-1-1",
            component: "tutorial",
            groupNumber: "1",
            sessionNumber: 1,
            day: 2,
            startTime: "10:45",
            endTime: "12:45",
            room: "C1.102",
            instructor: null,
            maximumCapacity: 40,
          },
        ],
      },
    });
  });

  it.each([0, 11, 1.5])("rejects invalid eligible semester %s", (semester) => {
    const detail = offering();
    expect(
      offeringFormToBody(
        { ...offeringToForm(detail), eligibleGroups: [{ major: "CS", semester }] },
        detail,
      ),
    ).toHaveProperty("error");
  });

  it("explains the assigned-student capacity minimum before sending a request", () => {
    const detail = offering();
    const values = offeringToForm(detail);
    values.slots[0]!.maximumCapacity = 14;
    expect(offeringFormToBody(values, detail)).toEqual({
      error:
        "lecture group 1, session 1: capacity must be a whole number of at least 15 (15 students are assigned).",
    });
  });
});
