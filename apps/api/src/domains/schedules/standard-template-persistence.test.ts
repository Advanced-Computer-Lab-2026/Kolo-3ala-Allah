import type { ClientSession } from "mongoose";
import { afterEach, expect, it, vi } from "vitest";
import { StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { updateStandardScheduleTemplate } from "./standard-template-service.js";

const { session, course, offering } = vi.hoisted(() => ({
  session: {} as ClientSession,
  course: {
    code: "CSEN 601",
    name: "Architecture",
    requiredSessions: { lecture: 1, tutorial: 0, lab: 0 },
  },
  offering: {
    academicTermId: "term-1",
    courseCode: "CSEN 601",
    published: true,
    revision: 3,
    eligibleGroups: [{ major: "CS", semester: 6 }],
    slots: [
      {
        id: "lecture-1-1",
        component: "lecture",
        groupNumber: "1",
        sessionNumber: 1,
        day: 0,
        startTime: "08:30",
        endTime: "10:00",
        room: "C1",
        maximumCapacity: 100,
        assignedStudentCount: 0,
      },
    ],
  },
}));
vi.mock("../offerings/service.js", () => ({
  withOfferingMutation: async (_term: string, operation: (s: ClientSession) => Promise<unknown>) =>
    operation(session),
  getTermOfferings: vi.fn(async () => [offering]),
}));
vi.mock("../courses/service.js", () => ({ getCoursesByCodes: vi.fn(async () => [course]) }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("conditions the production write on the exact template snapshot and advances even a same-millisecond timestamp", async () => {
  const instant = new Date("2026-10-09T10:00:00.000Z");
  vi.useFakeTimers();
  vi.setSystemTime(instant);
  const key = { academicTermId: "term-1", major: "CS", semester: 6, groupNumber: "2" };
  const assignments = [{ courseCode: course.code, offeringRevision: 3, slotIds: ["lecture-1-1"] }];
  const current = {
    ...key,
    _id: { toString: () => "template-1" },
    updatedAt: instant,
    published: true,
    assignments,
  };
  const find = vi
    .spyOn(StandardScheduleTemplate, "findOne")
    .mockReturnValue({ session: () => ({ lean: async () => current }) } as unknown as ReturnType<
      typeof StandardScheduleTemplate.findOne
    >);
  const save = vi.spyOn(StandardScheduleTemplate, "findOneAndUpdate").mockReturnValue({
    lean: async () => ({ ...current, updatedAt: new Date(instant.getTime() + 1) }),
  } as unknown as ReturnType<typeof StandardScheduleTemplate.findOneAndUpdate>);
  const studentWrite = vi.spyOn(StudentSchedule, "findOneAndUpdate");
  await updateStandardScheduleTemplate({
    ...key,
    expectedUpdatedAt: instant.toISOString(),
    assignments,
  });
  expect(find).toHaveBeenCalledWith(key);
  expect(save).toHaveBeenCalledWith(
    { ...key, updatedAt: instant },
    { $set: { assignments, updatedAt: new Date(instant.getTime() + 1) } },
    { returnDocument: "after", runValidators: true, session, timestamps: false },
  );
  expect(studentWrite).not.toHaveBeenCalled();
});
