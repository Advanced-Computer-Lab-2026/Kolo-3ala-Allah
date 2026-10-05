import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { RegisteredCourse, StudentScheduleView } from "./contract.js";
import { DraftNotReadyError } from "./service.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

const mockCourse: RegisteredCourse = {
  courseCode: "CSEN 601",
  courseTitle: "Computer Architecture",
  creditHours: 4,
  courseType: "core",
  lecture: {
    type: "lecture",
    groupNumber: "LEC 02",
    day: "Sunday",
    startTime: "08:30",
    endTime: "10:00",
    room: "C7.02",
    instructor: "Dr. Tamer Abdelrahman",
  },
  tutorial: {
    type: "tutorial",
    groupNumber: "T-04",
    day: "Tuesday",
    startTime: "10:15",
    endTime: "11:45",
    room: "C3.104",
    instructor: "Eng. Ahmed Hassan",
  },
  lab: {
    type: "lab",
    groupNumber: "Lab 02",
    day: "Tuesday",
    startTime: "12:00",
    endTime: "13:30",
    room: "C3.104",
    instructor: "Eng. Sarah Nabil",
  },
  slots: [],
};

const mockSchedule: StudentScheduleView = {
  studentUserId: "student-1",
  studentId: "64-10001",
  studentName: "Omar Ahmed",
  studentRole: "normal-student",
  academicTermId: "2024-2025-spring",
  scheduleGroupId: "CS-MET 04",
  status: "schedule-assigned",
  totalCreditHours: 4,
  registeredCourses: [mockCourse],
};

async function start(user: unknown, scheduleServiceOverrides = {}) {
  const auth = {
    api: { getSession: async () => (user ? { user } : null) },
  } as unknown as Auth;

  const schedules = {
    getStudentSchedule: vi.fn(async () => mockSchedule),
    getRegisteredCourseDetails: vi.fn(async (_user: any, code: string) => {
      if (code.toUpperCase().replace(/\s+/g, "") === "CSEN601") return mockCourse;
      return null;
    }),
    ...scheduleServiceOverrides,
  };

  server = createApp(auth, { schedules }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const address = server.address() as { port: number };
  return { base: `http://127.0.0.1:${address.port}/api/schedules`, schedules };
}

describe("schedules routes authorization and endpoints", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const { base } = await start(null);
    const res = await fetch(`${base}/my-schedule`);
    expect(res.status).toBe(401);
  });

  it("rejects non-student accounts with 403", async () => {
    const { base } = await start({
      id: "admin-1",
      name: "Admin",
      email: "admin@guc.edu.eg",
      role: "administrator",
      active: true,
    });
    const res = await fetch(`${base}/my-schedule`);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.message).toContain("Only normal and advising students");
  });

  it("returns student registered schedule for normal student", async () => {
    const { base, schedules } = await start({
      id: "student-1",
      name: "Omar Ahmed",
      email: "omar.ahmed@student.guc.edu.eg",
      role: "normal-student",
      active: true,
    });
    const res = await fetch(`${base}/my-schedule`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.studentUserId).toBe("student-1");
    expect(body.status).toBe("schedule-assigned");
    expect(body.registeredCourses).toHaveLength(1);
    expect(body.registeredCourses[0].courseCode).toBe("CSEN 601");
    expect(schedules.getStudentSchedule).toHaveBeenCalled();
  });

  it("returns course details including assigned lecture, tutorial and lab for a selected course", async () => {
    const { base, schedules } = await start({
      id: "student-1",
      name: "Omar Ahmed",
      email: "omar.ahmed@student.guc.edu.eg",
      role: "normal-student",
      active: true,
    });
    const res = await fetch(`${base}/my-schedule/courses/CSEN%20601`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.courseCode).toBe("CSEN 601");
    expect(body.courseTitle).toBe("Computer Architecture");
    expect(body.lecture).toEqual({
      type: "lecture",
      groupNumber: "LEC 02",
      day: "Sunday",
      startTime: "08:30",
      endTime: "10:00",
      room: "C7.02",
      instructor: "Dr. Tamer Abdelrahman",
    });
    expect(body.tutorial).toEqual({
      type: "tutorial",
      groupNumber: "T-04",
      day: "Tuesday",
      startTime: "10:15",
      endTime: "11:45",
      room: "C3.104",
      instructor: "Eng. Ahmed Hassan",
    });
    expect(body.lab).toEqual({
      type: "lab",
      groupNumber: "Lab 02",
      day: "Tuesday",
      startTime: "12:00",
      endTime: "13:30",
      room: "C3.104",
      instructor: "Eng. Sarah Nabil",
    });
    expect(schedules.getRegisteredCourseDetails).toHaveBeenCalled();
  });

  it("returns 404 when selecting an unregistered course", async () => {
    const { base } = await start({
      id: "student-1",
      name: "Omar Ahmed",
      email: "omar.ahmed@student.guc.edu.eg",
      role: "normal-student",
      active: true,
    });
    const res = await fetch(`${base}/my-schedule/courses/UNKNOWN%20101`);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.message).toContain("not found in registered courses");
  });

  it("returns 403 with DRAFT_NOT_READY when advising student schedule draft is not ready", async () => {
    const { base } = await start(
      {
        id: "advising-1",
        name: "Mohamed Salah",
        email: "mohamed.salah@student.guc.edu.eg",
        role: "advising-student",
        active: true,
      },
      {
        getStudentSchedule: vi.fn(async () => {
          throw new DraftNotReadyError(
            "Your schedule draft is currently in progress and will become available once marked Ready for Student Review.",
          );
        }),
      },
    );
    const res = await fetch(`${base}/my-schedule`);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.code).toBe("DRAFT_NOT_READY");
    expect(body.message).toContain("Ready for Student Review");
  });
});
