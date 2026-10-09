import { afterEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import { StandardTemplateError } from "./standard-template-service.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  server = undefined;
  vi.restoreAllMocks();
});

const template = {
  id: "507f1f77bcf86cd799439001",
  academicTermId: "term-2026-fall",
  major: "CS",
  semester: 6,
  groupNumber: "2",
  published: false,
  updatedAt: "2026-10-09T10:00:00.000Z",
  assignments: [
    { courseCode: "CSEN 601", offeringRevision: 3, slotIds: ["lecture-1-1", "tutorial-1-1"] },
  ],
};
const update = {
  academicTermId: template.academicTermId,
  major: template.major,
  semester: template.semester,
  groupNumber: template.groupNumber,
  expectedUpdatedAt: template.updatedAt,
  assignments: template.assignments,
};

function authFor(role: string | null = "coordinator", active = true) {
  const user = {
    id: "staff-1",
    name: "Staff",
    email: role?.endsWith("student") ? "student@student.guc.edu.eg" : "staff@guc.edu.eg",
    role,
    active,
  };
  return { api: { getSession: async () => (role ? { user } : null) } } as unknown as Auth;
}

async function startServer(
  auth: Auth,
  standardTemplates: NonNullable<NonNullable<Parameters<typeof createApp>[1]>["standardTemplates"]>,
) {
  server = createApp(auth, { standardTemplates }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const address = server.address() as { port: number };
  return `http://127.0.0.1:${address.port}`;
}

function put(baseUrl: string, body: unknown = update) {
  return fetch(`${baseUrl}/api/schedules/standard-templates`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const optionsPath = `/api/schedules/standard-templates/options?academicTermId=${template.academicTermId}&major=CS&semester=6`;

describe("REQ-29 standard schedule template routes", () => {
  it("allows a Coordinator to list and update the exact template", async () => {
    const list = vi.fn(async () => [template]);
    const updateTemplate = vi.fn(async () => template);
    const baseUrl = await startServer(authFor(), { list, update: updateTemplate });
    const listResponse = await fetch(`${baseUrl}/api/schedules/standard-templates`);
    expect(listResponse.status).toBe(200);
    expect(await listResponse.json()).toEqual([template]);
    const response = await put(baseUrl);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(template);
    expect(updateTemplate).toHaveBeenCalledWith(update);
  });

  it.each(["administrator", "advisor", "normal-student", "advising-student"])(
    "rejects %s before reading or changing templates",
    async (role) => {
      const list = vi.fn(async () => [template]);
      const updateTemplate = vi.fn(async () => template);
      const options = vi.fn(async () => []);
      const baseUrl = await startServer(authFor(role), { list, update: updateTemplate, options });
      expect((await fetch(`${baseUrl}/api/schedules/standard-templates`)).status).toBe(403);
      expect((await put(baseUrl)).status).toBe(403);
      expect((await fetch(`${baseUrl}${optionsPath}`)).status).toBe(403);
      expect(list).not.toHaveBeenCalled();
      expect(updateTemplate).not.toHaveBeenCalled();
      expect(options).not.toHaveBeenCalled();
    },
  );

  it.each([
    [null, true],
    ["coordinator", false],
  ] as const)("rejects unauthenticated/inactive accounts", async (role, active) => {
    const updateTemplate = vi.fn(async () => template);
    const baseUrl = await startServer(authFor(role, active), { update: updateTemplate });
    expect((await put(baseUrl)).status).toBe(401);
    expect(updateTemplate).not.toHaveBeenCalled();
  });

  it.each([
    { ...update, expectedUpdatedAt: undefined },
    { ...update, assignments: [{ courseCode: "", offeringRevision: 0 }] },
    { ...update, semester: 0 },
    { ...update, groupNumber: " " },
  ])("validates input before calling the update service", async (body) => {
    const updateTemplate = vi.fn(async () => template);
    const baseUrl = await startServer(authFor(), { update: updateTemplate });
    expect((await put(baseUrl, body)).status).toBe(400);
    expect(updateTemplate).not.toHaveBeenCalled();
  });

  it("returns 404 without creating a missing compound-key template", async () => {
    const baseUrl = await startServer(authFor(), { update: vi.fn(async () => null) });
    const response = await put(baseUrl);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Standard schedule template not found." });
  });

  it.each([400, 409] as const)("maps academic/concurrent update errors to %s", async (status) => {
    const baseUrl = await startServer(authFor(), {
      update: async () => {
        throw new StandardTemplateError("Update rejected", status);
      },
    });
    const response = await put(baseUrl);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ message: "Update rejected" });
  });

  it("loads only the selected term, major and semester's offering choices", async () => {
    const options = vi.fn(async () => []);
    const baseUrl = await startServer(authFor(), { options });
    expect((await fetch(`${baseUrl}${optionsPath}`)).status).toBe(200);
    expect(options).toHaveBeenCalledWith(template.academicTermId, "CS", 6);
    expect(
      (await fetch(`${baseUrl}${optionsPath.replace("semester=6", "semester=invalid")}`)).status,
    ).toBe(400);
    expect(options).toHaveBeenCalledTimes(1);
  });
});
