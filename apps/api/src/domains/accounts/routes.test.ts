import { afterEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import { roles } from "./policy.js";
import type { CurrentAccount } from "./service.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

describe("profile authorization boundary", () => {
  it.each(roles)("serves only the current %s, even when another ID is supplied", async (role) => {
    const user = {
      id: "self",
      name: "My Name",
      email: `self@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
      role,
      active: true,
    };
    const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
    const getOwnProfile = vi.fn(async (current: CurrentAccount) => ({
      id: current.id,
      fullName: current.name,
      email: current.email,
      role: current.role,
      student: null,
    }));
    server = createApp(auth, { profiles: { getOwnProfile, getAllStudents: vi.fn() } }).listen(
      0,
      "127.0.0.1",
    );
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/accounts/profile?userId=other`,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: "self", role });
    expect(getOwnProfile).toHaveBeenCalledWith(user);
    expect(
      (await fetch(`http://127.0.0.1:${address.port}/api/accounts/profile/other`)).status,
    ).toBe(404);
  });
  it.each([null, { user: { email: "staff@guc.edu.eg", role: "advisor", active: false } }])(
    "blocks missing or inactive sessions",
    async (session) => {
      const auth = { api: { getSession: async () => session } } as unknown as Auth;
      const getOwnProfile = vi.fn();
      server = createApp(auth, { profiles: { getOwnProfile, getAllStudents: vi.fn() } }).listen(
        0,
        "127.0.0.1",
      );
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };
      expect((await fetch(`http://127.0.0.1:${address.port}/api/accounts/profile`)).status).toBe(
        401,
      );
      expect(getOwnProfile).not.toHaveBeenCalled();
    },
  );

  describe("student roster authorization", () => {
    it.each(["administrator", "coordinator"] as const)(
      "allows %s to access the student roster",
      async (role) => {
        const user = {
          id: "staff-1",
          name: "Staff Member",
          email: `${role}@guc.edu.eg`,
          role,
          active: true,
        };
        const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
        const getAllStudents = vi.fn(async () => []);
        server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
          0,
          "127.0.0.1",
        );
        await new Promise<void>((resolve) => server!.once("listening", resolve));
        const address = server.address() as { port: number };
        const response = await fetch(`http://127.0.0.1:${address.port}/api/accounts/students`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([]);
        expect(getAllStudents).toHaveBeenCalled();
      },
    );

    it.each(["normal-student", "advising-student", "advisor"] as const)(
      "forbids %s from accessing the student roster",
      async (role) => {
        const user = {
          id: "user-1",
          name: "Non Admin User",
          email: `user@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
          role,
          active: true,
        };
        const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
        const getAllStudents = vi.fn();
        server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
          0,
          "127.0.0.1",
        );
        await new Promise<void>((resolve) => server!.once("listening", resolve));
        const address = server.address() as { port: number };
        const response = await fetch(`http://127.0.0.1:${address.port}/api/accounts/students`);
        expect(response.status).toBe(403);
        expect(getAllStudents).not.toHaveBeenCalled();
      },
    );

    it("rejects unauthenticated requests to the student roster", async () => {
      const auth = { api: { getSession: async () => null } } as unknown as Auth;
      const getAllStudents = vi.fn();
      server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
        0,
        "127.0.0.1",
      );
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };
      const response = await fetch(`http://127.0.0.1:${address.port}/api/accounts/students`);
      expect(response.status).toBe(401);
      expect(getAllStudents).not.toHaveBeenCalled();
    });

    it("passes search query parameter to getAllStudents", async () => {
      const user = {
        id: "staff-1",
        name: "Staff Member",
        email: "coordinator@guc.edu.eg",
        role: "coordinator" as const,
        active: true,
      };
      const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
      const getAllStudents = vi.fn(async () => []);
      server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
        0,
        "127.0.0.1",
      );
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/accounts/students?search=64-11111`,
      );
      expect(response.status).toBe(200);
      expect(getAllStudents).toHaveBeenCalledWith({ search: "64-11111" });
    });

    it("passes q query parameter to getAllStudents as search filter", async () => {
      const user = {
        id: "staff-1",
        name: "Staff Member",
        email: "administrator@guc.edu.eg",
        role: "administrator" as const,
        active: true,
      };
      const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
      const getAllStudents = vi.fn(async () => []);
      server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
        0,
        "127.0.0.1",
      );
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/accounts/students?q=student@student.guc.edu.eg`,
      );
      expect(response.status).toBe(200);
      expect(getAllStudents).toHaveBeenCalledWith({ search: "student@student.guc.edu.eg" });
    });

    it("rejects search queries that exceed maximum allowed length", async () => {
      const user = {
        id: "staff-1",
        name: "Staff Member",
        email: "coordinator@guc.edu.eg",
        role: "coordinator" as const,
        active: true,
      };
      const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
      const getAllStudents = vi.fn();
      server = createApp(auth, { profiles: { getOwnProfile: vi.fn(), getAllStudents } }).listen(
        0,
        "127.0.0.1",
      );
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };
      const longQuery = "a".repeat(101);
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/accounts/students?search=${longQuery}`,
      );
      expect(response.status).toBe(400);
      expect(getAllStudents).not.toHaveBeenCalled();
    });
  });
});
