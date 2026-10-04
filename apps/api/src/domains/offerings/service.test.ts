import { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCoursesByCodes } from "../courses/service.js";
import { getAcademicTerm } from "../terms/service.js";
import type { CreateOfferingInput } from "./contract.js";
import { CourseOffering } from "./model.js";
import {
  DuplicateOfferingError,
  OfferingReferenceError,
  buildOfferingSlots,
  createOffering,
  isCourseCodeOffered,
} from "./service.js";

vi.mock("../terms/service.js", () => ({ getAcademicTerm: vi.fn() }));
vi.mock("../courses/service.js", () => ({ getCoursesByCodes: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

describe("course-code references (REQ-20)", () => {
  it.each([
    [{ _id: "offering" }, true],
    [null, false],
  ])("answers from CourseOffering.courseCode (%o)", async (found, expected) => {
    const exists = vi.spyOn(CourseOffering, "exists").mockResolvedValue(found as never);
    expect(await isCourseCodeOffered("CSEN 102")).toBe(expected);
    expect(exists).toHaveBeenCalledWith({ courseCode: "CSEN 102" });
  });
});

describe("course offering creation (REQ-22)", () => {
  const termId = new Types.ObjectId();
  const course = {
    code: "CSEN 501",
    name: "Computer Networks",
    creditHours: 4,
    courseType: "core",
    faculty: "MET",
  };
  const input = (): CreateOfferingInput => ({
    academicTermId: termId.toString(),
    courseCode: "CSEN 501",
    instructors: ["Dr. Networks", "Dr. Networks", "Eng. Labs"],
    eligibleGroups: [
      { major: "CS", semester: 5 },
      { major: "CS", semester: 5 },
      { major: "DMET", semester: 5 },
    ],
    published: false,
    slots: [
      {
        component: "lecture",
        groupNumber: "1",
        day: 0,
        startTime: "08:30",
        endTime: "10:30",
        room: "C1.101",
        maximumCapacity: 120,
      },
      {
        component: "lecture",
        groupNumber: "1",
        day: 2,
        startTime: "08:30",
        endTime: "10:30",
        room: "C1.101",
        maximumCapacity: 120,
      },
      {
        component: "tutorial",
        groupNumber: "3",
        day: 1,
        startTime: "10:45",
        endTime: "12:15",
        room: "C3.204",
        maximumCapacity: 30,
      },
      {
        component: "lab",
        groupNumber: "2",
        day: 4,
        startTime: "13:00",
        endTime: "14:30",
        room: "C7.201",
        maximumCapacity: 20,
      },
    ],
  });

  let create: ReturnType<typeof vi.spyOn>;
  let exists: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.mocked(getAcademicTerm).mockResolvedValue({ _id: termId } as never);
    vi.mocked(getCoursesByCodes).mockResolvedValue([course] as never);
    exists = vi.spyOn(CourseOffering, "exists").mockResolvedValue(null as never);
    create = vi.spyOn(CourseOffering, "create").mockImplementation((async (doc: unknown) => {
      const offering = new CourseOffering(doc);
      await offering.validate();
      return offering;
    }) as never);
  });

  it("persists the offering through the existing model and returns its detail view", async () => {
    const view = await createOffering(input());
    expect(getAcademicTerm).toHaveBeenCalledWith(termId.toString());
    expect(getCoursesByCodes).toHaveBeenCalledWith(["CSEN 501"]);
    expect(exists).toHaveBeenCalledWith({
      academicTermId: termId.toString(),
      courseCode: "CSEN 501",
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(view).toMatchObject({
      academicTermId: termId.toString(),
      course: { code: "CSEN 501", name: "Computer Networks", creditHours: 4 },
      revision: 1,
      published: false,
      instructors: ["Dr. Networks", "Eng. Labs"],
      eligibleGroups: [
        { major: "CS", semester: 5 },
        { major: "DMET", semester: 5 },
      ],
      slotCount: 4,
      maximumCapacity: 290,
      assignedStudentCount: 0,
      remainingCapacity: 290,
    });
    expect(view.id).toMatch(/^[a-f\d]{24}$/);
  });

  it("records every group's type, number, day, times, room and capacity", async () => {
    const view = await createOffering(input());
    expect(view.slots).toEqual([
      {
        id: "lecture-1-1",
        component: "lecture",
        groupNumber: "1",
        sessionNumber: 1,
        day: 0,
        startTime: "08:30",
        endTime: "10:30",
        room: "C1.101",
        instructor: null,
        maximumCapacity: 120,
        assignedStudentCount: 0,
        remainingCapacity: 120,
      },
      {
        id: "lecture-1-2",
        component: "lecture",
        groupNumber: "1",
        sessionNumber: 2,
        day: 2,
        startTime: "08:30",
        endTime: "10:30",
        room: "C1.101",
        instructor: null,
        maximumCapacity: 120,
        assignedStudentCount: 0,
        remainingCapacity: 120,
      },
      {
        id: "tutorial-3-1",
        component: "tutorial",
        groupNumber: "3",
        sessionNumber: 1,
        day: 1,
        startTime: "10:45",
        endTime: "12:15",
        room: "C3.204",
        instructor: null,
        maximumCapacity: 30,
        assignedStudentCount: 0,
        remainingCapacity: 30,
      },
      {
        id: "lab-2-1",
        component: "lab",
        groupNumber: "2",
        sessionNumber: 1,
        day: 4,
        startTime: "13:00",
        endTime: "14:30",
        room: "C7.201",
        instructor: null,
        maximumCapacity: 20,
        assignedStudentCount: 0,
        remainingCapacity: 20,
      },
    ]);
  });

  it("stores a zero assigned-student count and never stores remaining capacity", async () => {
    const tampered = input();
    tampered.slots = tampered.slots.map((slot) => ({
      ...slot,
      assignedStudentCount: 50,
      remainingCapacity: 999,
    })) as never;
    await createOffering(tampered);
    const stored = create.mock.calls[0]![0] as { slots: Record<string, unknown>[] };
    for (const slot of stored.slots) {
      expect(slot.assignedStudentCount).toBe(0);
      expect(slot).not.toHaveProperty("remainingCapacity");
    }
  });

  it("stores the published status chosen by the administrator", async () => {
    expect((await createOffering({ ...input(), published: true })).published).toBe(true);
    expect((await createOffering({ ...input(), published: false })).published).toBe(false);
  });

  it("rejects a term that does not exist without writing", async () => {
    vi.mocked(getAcademicTerm).mockResolvedValueOnce(null);
    await expect(createOffering(input())).rejects.toThrow(
      new OfferingReferenceError("The selected academic term does not exist."),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a course that is not in the catalogue without writing", async () => {
    vi.mocked(getCoursesByCodes).mockResolvedValueOnce([]);
    await expect(createOffering(input())).rejects.toThrow(
      new OfferingReferenceError("The selected course does not exist in the course catalogue."),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a second offering of the same course in the same term", async () => {
    exists.mockResolvedValueOnce({ _id: new Types.ObjectId() } as never);
    await expect(createOffering(input())).rejects.toBeInstanceOf(DuplicateOfferingError);
    expect(create).not.toHaveBeenCalled();
  });

  it("maps a concurrent unique-index violation to a duplicate offering", async () => {
    create.mockRejectedValueOnce(Object.assign(new Error("E11000 duplicate key"), { code: 11000 }));
    await expect(createOffering(input())).rejects.toBeInstanceOf(DuplicateOfferingError);
  });

  it("propagates unexpected persistence errors", async () => {
    create.mockRejectedValueOnce(new Error("connection lost"));
    await expect(createOffering(input())).rejects.toThrow("connection lost");
  });
});

describe("offering slot construction (REQ-22)", () => {
  it("numbers sessions within each type and group in submission order", () => {
    const slot = { day: 0, startTime: "08:30", endTime: "10:00", room: "R", maximumCapacity: 5 };
    const built = buildOfferingSlots([
      { ...slot, component: "tutorial", groupNumber: "1" },
      { ...slot, component: "tutorial", groupNumber: "2" },
      { ...slot, component: "tutorial", groupNumber: "1" },
      { ...slot, component: "lab", groupNumber: "1" },
    ]);
    expect(built.map((s) => [s.id, s.sessionNumber])).toEqual([
      ["tutorial-1-1", 1],
      ["tutorial-2-1", 1],
      ["tutorial-1-2", 2],
      ["lab-1-1", 1],
    ]);
    expect(built.every((s) => s.assignedStudentCount === 0 && s.instructor === null)).toBe(true);
  });
});
