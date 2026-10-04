import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { CourseView, CreateCourseInput } from "./contract.js";
import {
  CourseInUseError,
  CourseNotFoundError,
  DuplicateCourseError,
  InvalidCourseError,
} from "./service.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

const validCourse: CreateCourseInput = {
  code: "CSEN 102",
  name: "Introduction to Computer Science",
  creditHours: 6,
  courseType: "core",
  faculty: "MET",
  majors: ["CS", "DMET"],
  recommendedSemesters: [1],
  offeringSeasons: ["winter"],
  prerequisites: [],
  requiredSessions: {
    lecture: 1,
    tutorial: 1,
    lab: 1,
  },
};

const created: CourseView = {
  id: "c31000000000000000000001",
  ...validCourse,
  createdAt: "2026-10-04T12:00:00.000Z",
  updatedAt: "2026-10-04T12:00:00.000Z",
};

const user = (role: string, active = true) => ({
  id: "caller",
  name: "Caller",
  email: `caller@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
  role,
  active,
});

async function start(sessionUser: unknown) {
  const auth = {
    api: { getSession: async () => (sessionUser ? { user: sessionUser } : null) },
  } as unknown as Auth;

  const courses = {
    createCourse: vi.fn(async () => created),
    deleteCourse: vi.fn(async () => created),
    listCourses: vi.fn(async () => [created]),
    getCoursesByCodes: vi.fn(async () => []),
  };

  server = createApp(auth, { courses }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/courses`;

  const post = (body: unknown, origin: string | null = "http://localhost:5173") =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
      body: JSON.stringify(body),
    });

  const get = () => fetch(url);
  const remove = (courseId: string, origin: string | null = "http://localhost:5173") =>
    fetch(`${url}/${courseId}`, { method: "DELETE", headers: origin ? { Origin: origin } : {} });

  return { post, get, remove, courses };
}

describe("POST /api/courses", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const api = await start(null);
    const res = await api.post(validCourse);
    expect(res.status).toBe(401);
  });

  for (const role of ["normal-student", "advising-student", "advisor", "coordinator"]) {
    it(`rejects non-administrator role "${role}" with 403`, async () => {
      const api = await start(user(role));
      const res = await api.post(validCourse);
      expect(res.status).toBe(403);
      expect((await res.json()).message).toContain("Only administrators can create courses");
    });
  }

  it("rejects untrusted request origins with 403", async () => {
    const api = await start(user("administrator"));
    const res = await api.post(validCourse, "https://evil.example.com");
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("Untrusted request origin.");
  });

  it("creates a course and returns 201 for an administrator", async () => {
    const api = await start(user("administrator"));
    const res = await api.post(validCourse);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.code).toBe("CSEN 102");
    expect(body.name).toBe("Introduction to Computer Science");
    expect(body.courseType).toBe("core");
    expect(api.courses.createCourse).toHaveBeenCalledWith(validCourse);
  });

  it("rejects invalid input schema with 400", async () => {
    const api = await start(user("administrator"));
    const invalidInputs = [
      { ...validCourse, code: "" },
      { ...validCourse, name: "" },
      { ...validCourse, creditHours: -1 },
      { ...validCourse, courseType: "unknown" },
      { ...validCourse, faculty: "" },
      { ...validCourse, majors: [] },
      { ...validCourse, recommendedSemesters: [] },
      { ...validCourse, recommendedSemesters: [0] },
      { ...validCourse, recommendedSemesters: [11] },
      { ...validCourse, offeringSeasons: [] },
      { ...validCourse, offeringSeasons: ["invalid-season"] },
    ];

    for (const input of invalidInputs) {
      const res = await api.post(input);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.message).toBeTruthy();
    }
  });

  it("returns 409 when the course code already exists", async () => {
    const api = await start(user("administrator"));
    api.courses.createCourse.mockRejectedValueOnce(new DuplicateCourseError("CSEN 102"));
    const res = await api.post(validCourse);
    expect(res.status).toBe(409);
    expect((await res.json()).message).toContain("already exists");
  });

  it("returns 400 when a prerequisite does not exist in the catalogue", async () => {
    const api = await start(user("administrator"));
    api.courses.createCourse.mockRejectedValueOnce(
      new InvalidCourseError(
        'Prerequisite course "CSEN 999" does not exist in the course catalogue.',
      ),
    );
    const res = await api.post({ ...validCourse, prerequisites: ["CSEN 999"] });
    expect(res.status).toBe(400);
    expect((await res.json()).message).toContain("does not exist in the course catalogue");
  });
});

describe("GET /api/courses", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const api = await start(null);
    const res = await api.get();
    expect(res.status).toBe(401);
  });

  it("returns 200 and course list for authenticated users", async () => {
    const api = await start(user("administrator"));
    const res = await api.get();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body[0]?.code).toBe("CSEN 102");
  });
});

describe("DELETE /api/courses/:courseId", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const api = await start(null);
    expect((await api.remove(created.id)).status).toBe(401);
  });

  it("rejects non-administrators with 403", async () => {
    const api = await start(user("coordinator"));
    const res = await api.remove(created.id);
    expect(res.status).toBe(403);
    expect((await res.json()).message).toContain("Only administrators can delete");
  });

  it("rejects an untrusted request origin with 403", async () => {
    const api = await start(user("administrator"));
    expect((await api.remove(created.id, "https://evil.example.com")).status).toBe(403);
  });

  it("deletes a course for an administrator", async () => {
    const api = await start(user("administrator"));
    const res = await api.remove(created.id);
    expect(res.status).toBe(204);
    expect(api.courses.deleteCourse).toHaveBeenCalledWith(created.id);
  });

  it("returns 404 when the course no longer exists", async () => {
    const api = await start(user("administrator"));
    api.courses.deleteCourse.mockRejectedValueOnce(new CourseNotFoundError());
    expect((await api.remove(created.id)).status).toBe(404);
  });

  it("returns 409 when another course requires this course", async () => {
    const api = await start(user("administrator"));
    api.courses.deleteCourse.mockRejectedValueOnce(new CourseInUseError("CSEN 102", "CSEN 901"));
    const res = await api.remove(created.id);
    expect(res.status).toBe(409);
    expect((await res.json()).message).toContain("prerequisite");
  });
});
