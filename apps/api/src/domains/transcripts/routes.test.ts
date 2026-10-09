import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { Transcript } from "./contract.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

async function start(session: unknown) {
  const auth = { api: { getSession: async () => session } } as unknown as Auth;
  const transcript: Transcript = {
    academicYear: "2026/2027",
    student: { id: "self", fullName: "Student", studentId: "64-10001" },
    courses: [],
  };
  const service = {
    listAcademicYears: vi.fn(async () => ["2026/2027"]),
    getTranscript: vi.fn(async () => transcript),
  };
  server = createApp(auth, { transcripts: service }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  return {
    service,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}/api/transcripts`,
  };
}

describe("transcript HTTP boundary", () => {
  it("requires an active session", async () => {
    const { service, url } = await start(null);
    expect((await fetch(`${url}/me/academic-years`)).status).toBe(401);
    expect(service.listAcademicYears).not.toHaveBeenCalled();
  });

  it("uses the session identity for own-transcript routes", async () => {
    const user = {
      id: "self",
      name: "Student",
      email: "student@student.guc.edu.eg",
      role: "advising-student",
      active: true,
    };
    const { service, url } = await start({ user });
    expect((await fetch(`${url}/me/academic-years?studentId=other`)).status).toBe(200);
    expect(service.listAcademicYears).toHaveBeenCalledWith(user, "self");
    expect((await fetch(`${url}/me?studentId=other&academicYear=2026%2F2027`)).status).toBe(200);
    expect(service.getTranscript).toHaveBeenCalledWith(user, "self", "2026/2027");
  });

  it("rejects invalid identifiers and years", async () => {
    const user = {
      id: "staff",
      name: "Staff",
      email: "staff@guc.edu.eg",
      role: "coordinator",
      active: true,
    };
    const { service, url } = await start({ user });
    expect((await fetch(`${url}/students/invalid/academic-years`)).status).toBe(400);
    expect((await fetch(`${url}/me?academicYear=invalid`)).status).toBe(400);
    expect(service.listAcademicYears).not.toHaveBeenCalled();
    expect(service.getTranscript).not.toHaveBeenCalled();
  });
});
