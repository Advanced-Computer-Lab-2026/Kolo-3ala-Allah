import { afterEach, describe, expect, it, vi } from "vitest";
import { ScheduleWorkflow } from "./model.js";
import { getScheduleSummary } from "./service.js";

afterEach(() => vi.restoreAllMocks());

describe("current-term schedule summary", () => {
  it("looks up only the student's current term and derives status from its actions", async () => {
    const find = vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [
          { action: "draft", occurredAt: new Date("2026-09-29T12:00:00Z") },
          { action: "ready-for-student-review", occurredAt: new Date("2026-09-30T09:00:00Z") },
        ],
      }),
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);

    expect(await getScheduleSummary("student-1", "advising-student", "term-1")).toEqual({
      status: "ready-for-student-review",
      blockingStep: null,
      updatedAt: "2026-09-30T09:00:00.000Z",
    });
    expect(find).toHaveBeenCalledWith({ studentUserId: "student-1", academicTermId: "term-1" });
  });

  it.each(["normal-student", "advising-student"] as const)(
    "does not read another term when a %s has no current term",
    async (role) => {
      const find = vi.spyOn(ScheduleWorkflow, "findOne");
      expect(await getScheduleSummary("student-1", role, null)).toEqual({
        status: role === "normal-student" ? "not-assigned" : "not-started",
        blockingStep: null,
        updatedAt: null,
      });
      expect(find).not.toHaveBeenCalled();
    },
  );

  it("returns the initial status when the current term has no workflow", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => null,
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);
    expect(await getScheduleSummary("student-1", "normal-student", "term-1")).toEqual({
      status: "not-assigned",
      blockingStep: null,
      updatedAt: null,
    });
  });
});

describe("getStudentSchedule and getRegisteredCourseDetails", () => {
  const mockCourse = {
    courseCode: "CSEN 601",
    courseTitle: "Computer Architecture",
    creditHours: 4,
    courseType: "core" as const,
    lecture: {
      type: "lecture" as const,
      groupNumber: "LEC 02",
      day: "Sunday" as const,
      startTime: "08:30",
      endTime: "10:00",
      room: "C7.02",
      instructor: "Dr. Tamer Abdelrahman",
    },
    tutorial: {
      type: "tutorial" as const,
      groupNumber: "T-04",
      day: "Tuesday" as const,
      startTime: "10:15",
      endTime: "11:45",
      room: "C3.104",
      instructor: "Eng. Ahmed Hassan",
    },
    lab: {
      type: "lab" as const,
      groupNumber: "Lab 02",
      day: "Tuesday" as const,
      startTime: "12:00",
      endTime: "13:30",
      room: "C3.104",
      instructor: "Eng. Sarah Nabil",
    },
    slots: [],
  };

  const mockCourseNoLab = {
    courseCode: "MATH 501",
    courseTitle: "Discrete Mathematics",
    creditHours: 4,
    courseType: "core" as const,
    lecture: {
      type: "lecture" as const,
      groupNumber: "LEC 01",
      day: "Sunday" as const,
      startTime: "10:15",
      endTime: "11:45",
      room: "C5.201",
      instructor: "Dr. Noha Farouk",
    },
    tutorial: {
      type: "tutorial" as const,
      groupNumber: "T-04",
      day: "Monday" as const,
      startTime: "12:00",
      endTime: "13:30",
      room: "C5.201",
      instructor: "Eng. Kareem Adel",
    },
    lab: null,
    slots: [],
  };

  it("allows a normal student to view their assigned registered courses and total credits", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [{ action: "schedule-assigned", occurredAt: new Date("2026-09-30T10:00:00Z") }],
      }),
    } as any);

    const { StudentSchedule } = await import("./model.js");
    vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      lean: async () => ({
        studentUserId: "student-1",
        academicTermId: "2024-2025-spring",
        scheduleGroupId: "CS-MET 04",
        courses: [mockCourse, mockCourseNoLab],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10001",
      currentAcademicTermId: "2024-2025-spring",
      studyGroup: "CS-MET 04",
    } as any);

    const { getStudentSchedule } = await import("./service.js");
    const result = await getStudentSchedule({
      id: "student-1",
      role: "normal-student",
      name: "Omar Ahmed",
    });

    expect(result.status).toBe("schedule-assigned");
    expect(result.totalCreditHours).toBe(8);
    expect(result.registeredCourses).toHaveLength(2);
    expect(result.registeredCourses[0]!.courseCode).toBe("CSEN 601");
    expect(result.registeredCourses[0]!.lecture?.room).toBe("C7.02");
    expect(result.registeredCourses[0]!.tutorial?.groupNumber).toBe("T-04");
    expect(result.registeredCourses[0]!.lab?.instructor).toBe("Eng. Sarah Nabil");
  });

  it("selects a registered course and retrieves its assigned lecture, tutorial and lab details", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [{ action: "schedule-assigned", occurredAt: new Date("2026-09-30T10:00:00Z") }],
      }),
    } as any);

    const { StudentSchedule } = await import("./model.js");
    vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      lean: async () => ({
        studentUserId: "student-1",
        academicTermId: "2024-2025-spring",
        scheduleGroupId: "CS-MET 04",
        courses: [mockCourse, mockCourseNoLab],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10001",
      currentAcademicTermId: "2024-2025-spring",
    } as any);

    const { getRegisteredCourseDetails } = await import("./service.js");
    const courseDetails = await getRegisteredCourseDetails(
      { id: "student-1", role: "normal-student", name: "Omar Ahmed" },
      "CSEN 601",
    );

    expect(courseDetails).not.toBeNull();
    expect(courseDetails?.courseCode).toBe("CSEN 601");
    expect(courseDetails?.courseTitle).toBe("Computer Architecture");
    expect(courseDetails?.lecture).toEqual({
      type: "lecture",
      groupNumber: "LEC 02",
      day: "Sunday",
      startTime: "08:30",
      endTime: "10:00",
      room: "C7.02",
      instructor: "Dr. Tamer Abdelrahman",
    });
    expect(courseDetails?.tutorial).toEqual({
      type: "tutorial",
      groupNumber: "T-04",
      day: "Tuesday",
      startTime: "10:15",
      endTime: "11:45",
      room: "C3.104",
      instructor: "Eng. Ahmed Hassan",
    });
    expect(courseDetails?.lab).toEqual({
      type: "lab",
      groupNumber: "Lab 02",
      day: "Tuesday",
      startTime: "12:00",
      endTime: "13:30",
      room: "C3.104",
      instructor: "Eng. Sarah Nabil",
    });
  });

  it("selects a registered course that has no lab and returns lab as null", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [{ action: "schedule-assigned", occurredAt: new Date("2026-09-30T10:00:00Z") }],
      }),
    } as any);

    const { StudentSchedule } = await import("./model.js");
    vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      lean: async () => ({
        studentUserId: "student-1",
        academicTermId: "2024-2025-spring",
        courses: [mockCourse, mockCourseNoLab],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10001",
      currentAcademicTermId: "2024-2025-spring",
    } as any);

    const { getRegisteredCourseDetails } = await import("./service.js");
    const courseDetails = await getRegisteredCourseDetails(
      { id: "student-1", role: "normal-student" },
      "MATH 501",
    );

    expect(courseDetails).not.toBeNull();
    expect(courseDetails?.courseCode).toBe("MATH 501");
    expect(courseDetails?.lecture).not.toBeNull();
    expect(courseDetails?.tutorial).not.toBeNull();
    expect(courseDetails?.lab).toBeNull();
  });

  it("returns null when selecting a course not registered in the student's schedule", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [{ action: "schedule-assigned", occurredAt: new Date("2026-09-30T10:00:00Z") }],
      }),
    } as any);

    const { StudentSchedule } = await import("./model.js");
    vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      lean: async () => ({
        studentUserId: "student-1",
        academicTermId: "2024-2025-spring",
        courses: [mockCourse],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10001",
      currentAcademicTermId: "2024-2025-spring",
    } as any);

    const { getRegisteredCourseDetails } = await import("./service.js");
    const result = await getRegisteredCourseDetails(
      { id: "student-1", role: "normal-student" },
      "NONEXISTENT 999",
    );

    expect(result).toBeNull();
  });

  it("allows an advising student to view when schedule status is ready-for-student-review", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [
          { action: "draft", occurredAt: new Date("2026-09-28T10:00:00Z") },
          { action: "ready-for-student-review", occurredAt: new Date("2026-09-30T10:00:00Z") },
        ],
      }),
    } as any);

    const { StudentSchedule } = await import("./model.js");
    vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      lean: async () => ({
        studentUserId: "advising-1",
        academicTermId: "2024-2025-spring",
        scheduleGroupId: "DMET-02",
        courses: [mockCourse],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10002",
      currentAcademicTermId: "2024-2025-spring",
    } as any);

    const { getStudentSchedule } = await import("./service.js");
    const result = await getStudentSchedule({
      id: "advising-1",
      role: "advising-student",
      name: "Mohamed Salah",
    });

    expect(result.status).toBe("ready-for-student-review");
    expect(result.registeredCourses).toHaveLength(1);
  });

  it("hides incomplete draft schedules from advising students per Req 31", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [{ action: "draft", occurredAt: new Date("2026-09-28T10:00:00Z") }],
      }),
    } as any);

    const accountsService = await import("../accounts/service.js");
    vi.spyOn(accountsService, "getStudentProfile").mockResolvedValue({
      studentId: "64-10002",
      currentAcademicTermId: "2024-2025-spring",
    } as any);

    const { getStudentSchedule, DraftNotReadyError } = await import("./service.js");

    await expect(
      getStudentSchedule({ id: "advising-1", role: "advising-student", name: "Mohamed Salah" }),
    ).rejects.toThrow(DraftNotReadyError);
  });
});
