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
});
