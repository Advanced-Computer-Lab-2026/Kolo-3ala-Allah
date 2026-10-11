import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClientSession } from "mongoose";
import { StudentSchedule, StandardScheduleTemplate } from "./model.js";
import {
  findOfferingScheduleReferences,
  findStudentScheduleReferencesForOffering,
} from "./offering-references.js";

afterEach(() => vi.restoreAllMocks());

function query<T>(value: T) {
  const session = vi.fn();
  const result = {
    session,
    lean: vi.fn(async () => value),
  };
  session.mockReturnValue(result);
  return result;
}

describe("offering schedule references", () => {
  it("loads assigned student and template schedules in the caller session", async () => {
    const session = {} as ClientSession;
    const studentSchedules = [{ assignments: [{ courseCode: "CSEN 501", slotIds: [] }] }];
    const templates = [{ assignments: [{ courseCode: "CSEN 501", slotIds: [] }] }];
    const studentQuery = query(studentSchedules);
    const templateQuery = query(templates);
    vi.spyOn(StudentSchedule, "find").mockReturnValue(studentQuery as never);
    vi.spyOn(StandardScheduleTemplate, "find").mockReturnValue(templateQuery as never);

    await expect(findOfferingScheduleReferences("term-1", "CSEN 501", session)).resolves.toEqual({
      studentSchedules,
      standardTemplates: templates,
    });
    const filter = {
      academicTermId: "term-1",
      assignments: { $elemMatch: { courseCode: "CSEN 501" } },
    };
    expect(StudentSchedule.find).toHaveBeenCalledWith(filter);
    expect(StandardScheduleTemplate.find).toHaveBeenCalledWith(filter);
    expect(studentQuery.session).toHaveBeenCalledWith(session);
    expect(templateQuery.session).toHaveBeenCalledWith(session);
  });

  it("uses an optional session for student schedule references", async () => {
    const session = {} as ClientSession;
    const result = [{ assignments: [{ courseCode: "CSEN 501", slotIds: ["lecture-1-1"] }] }];
    const scopedQuery = query(result);
    vi.spyOn(StudentSchedule, "find").mockReturnValue(scopedQuery as never);

    await expect(
      findStudentScheduleReferencesForOffering("term-1", "CSEN 501", session),
    ).resolves.toEqual(result);
    expect(StudentSchedule.find).toHaveBeenCalledWith({
      academicTermId: "term-1",
      assignments: { $elemMatch: { courseCode: "CSEN 501" } },
    });
    expect(scopedQuery.session).toHaveBeenCalledWith(session);
  });
});
