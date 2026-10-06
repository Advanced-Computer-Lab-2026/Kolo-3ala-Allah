import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { assignStandardScheduleGroup } from "./service.js";

let server: Server | undefined;

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  server = undefined;
  vi.restoreAllMocks();
});

async function start(session: unknown) {
  const auth = { api: { getSession: async () => session } } as unknown as Auth;

  const service = {
    getWeeklySchedule: vi.fn(),
    listStudents: vi.fn(async () => []),
  };

  const assignGroup = vi.fn<typeof assignStandardScheduleGroup>();

  server = createApp(auth, {
    schedules: service,
    assignStandardScheduleGroup: assignGroup,
  }).listen(0, "127.0.0.1");

  await new Promise<void>((resolve) => server!.once("listening", resolve));

  return {
    service,
    assignGroup,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}/api/schedules`,
  };
}

describe("schedule HTTP boundary", () => {
  it.each([null, { user: { role: "advisor", email: "advisor@guc.edu.eg", active: false } }])(
    "rejects missing or inactive sessions",
    async (session) => {
      const { service, assignGroup, url } = await start(session);

      for (const path of ["/me", "/students", "/students/c31000000000000000000001"])
        expect((await fetch(url + path)).status).toBe(401);

      expect(service.getWeeklySchedule).not.toHaveBeenCalled();
      expect(service.listStudents).not.toHaveBeenCalled();
      expect(assignGroup).not.toHaveBeenCalled();
    },
  );

  it("ignores supplied target IDs on the own-schedule endpoint", async () => {
    const user = {
      id: "self",
      name: "Student",
      email: "student@student.guc.edu.eg",
      role: "normal-student",
      active: true,
    };

    const { service, url } = await start({ user });

    service.getWeeklySchedule.mockResolvedValue({
      student: {
        id: "self",
        fullName: "Student",
        studentId: null,
        studentType: "normal-student",
      },
      availability: "no-schedule",
      schedule: null,
    });

    expect((await fetch(`${url}/me?studentId=other`)).status).toBe(200);
    expect(service.getWeeklySchedule).toHaveBeenCalledWith(user, "self");
  });

  it("validates student identifiers and exposes no student-specific mutation route", async () => {
    const user = {
      id: "staff",
      name: "Staff",
      email: "staff@guc.edu.eg",
      role: "administrator",
      active: true,
    };

    const { service, url } = await start({ user });

    expect((await fetch(`${url}/students/invalid`)).status).toBe(400);

    for (const method of ["POST", "PUT", "PATCH", "DELETE"])
      expect(
        (
          await fetch(`${url}/students/c31000000000000000000001`, {
            method,
          })
        ).status,
      ).toBe(404);

    expect(service.getWeeklySchedule).not.toHaveBeenCalled();
  });

  it("allows a coordinator to assign a normal student to a standard schedule group", async () => {
    const user = {
      id: "coordinator-1",
      name: "Coordinator",
      email: "coordinator@guc.edu.eg",
      role: "coordinator",
      active: true,
    };

    const { assignGroup, url } = await start({ user });

    assignGroup.mockResolvedValue({
      studentUserId: "student-1",
      academicTermId: "term-1",
      kind: "standard",
      revision: 1,
      standardTemplateId: "template-1",
      groupNumber: "1",
      requiredCourseCodes: ["CSEN 501"],
      assignments: [],
    } as never);

    const response = await fetch(`${url}/standard-group`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentUserId: "student-1",
        academicTermId: "term-1",
        groupNumber: "1",
      }),
    });

    expect(response.status).toBe(200);

    expect(assignGroup).toHaveBeenCalledWith("student-1", "term-1", "1", "coordinator-1");

    expect(assignGroup).toHaveBeenCalledOnce();
  });

  it.each(["administrator", "advisor"])(
    "rejects a %s from assigning a standard schedule group",
    async (role) => {
      const user = {
        id: "user-1",
        name: "User",
        email: "user@guc.edu.eg",
        role,
        active: true,
      };

      const { assignGroup, url } = await start({ user });

      const response = await fetch(`${url}/standard-group`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studentUserId: "student-1",
          academicTermId: "term-1",
          groupNumber: "1",
        }),
      });

      expect(response.status).toBe(403);

      expect(await response.json()).toEqual({
        message: "Coordinator access required.",
      });

      expect(assignGroup).not.toHaveBeenCalled();
    },
  );

  it.each([
    {},
    { studentUserId: "student-1" },
    { studentUserId: "student-1", academicTermId: "term-1" },
    { studentUserId: "", academicTermId: "term-1", groupNumber: "1" },
    { studentUserId: "student-1", academicTermId: "", groupNumber: "1" },
    { studentUserId: "student-1", academicTermId: "term-1", groupNumber: "" },
  ])("rejects an invalid standard schedule group assignment body", async (body) => {
    const user = {
      id: "coordinator-1",
      name: "Coordinator",
      email: "coordinator@guc.edu.eg",
      role: "coordinator",
      active: true,
    };

    const { assignGroup, url } = await start({ user });

    const response = await fetch(`${url}/standard-group`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    expect(response.status).toBe(400);

    expect(await response.json()).toEqual({
      message: "Invalid schedule group assignment.",
    });

    expect(assignGroup).not.toHaveBeenCalled();
  });
});
