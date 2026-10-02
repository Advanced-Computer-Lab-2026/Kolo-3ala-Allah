import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

async function start(session: unknown) {
  const auth = { api: { getSession: async () => session } } as unknown as Auth;
  const service = { getWeeklySchedule: vi.fn(), listStudents: vi.fn(async () => []) };
  server = createApp(auth, { schedules: service }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  return {
    service,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}/api/schedules`,
  };
}
describe("schedule HTTP boundary", () => {
  it.each([null, { user: { role: "advisor", email: "advisor@guc.edu.eg", active: false } }])(
    "rejects missing or inactive sessions",
    async (session) => {
      const { service, url } = await start(session);
      for (const path of ["/me", "/students", "/students/c31000000000000000000001"])
        expect((await fetch(url + path)).status).toBe(401);
      expect(service.getWeeklySchedule).not.toHaveBeenCalled();
      expect(service.listStudents).not.toHaveBeenCalled();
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
      student: { id: "self", fullName: "Student", studentId: null, studentType: "normal-student" },
      availability: "no-schedule",
      schedule: null,
    });
    expect((await fetch(`${url}/me?studentId=other`)).status).toBe(200);
    expect(service.getWeeklySchedule).toHaveBeenCalledWith(user, "self");
  });
  it("validates identifiers and exposes no schedule mutation route, including for administrators", async () => {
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
      expect((await fetch(`${url}/students/c31000000000000000000001`, { method })).status).toBe(
        404,
      );
    expect(service.getWeeklySchedule).not.toHaveBeenCalled();
  });
});
