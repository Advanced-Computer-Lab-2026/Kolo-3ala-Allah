import { afterEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";

let server: Server | undefined;

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

describe("REQ-89 wallet authorization", () => {
  it("allows an advising student to view only their own wallet", async () => {
    const user = {
      id: "student-1",
      name: "Advising Student",
      email: "advising@student.guc.edu.eg",
      role: "advising-student" as const,
      active: true,
    };
    const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
    const getOwnWallet = vi.fn(async () => ({
      balance: 450,
      currency: "EGP" as const,
      transactions: [
        {
          id: "txn-2",
          type: "payment-debit" as const,
          amount: 750,
          occurredAt: "2026-10-02T11:15:00.000Z",
          related: { type: "payment" as const, id: "PAY-1", label: "Wallet payment" },
          resultingBalance: 450,
        },
      ],
    }));

    server = createApp(auth, { finance: { getOwnWallet } }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(`http://127.0.0.1:${address.port}/api/finance/wallet`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      balance: 450,
      currency: "EGP",
      transactions: [
        {
          id: "txn-2",
          type: "payment-debit",
          amount: 750,
          occurredAt: "2026-10-02T11:15:00.000Z",
          related: { type: "payment", id: "PAY-1", label: "Wallet payment" },
          resultingBalance: 450,
        },
      ],
    });
    expect(getOwnWallet).toHaveBeenCalledWith("student-1");
  });

  it.each(["normal-student", "advisor", "coordinator", "administrator"] as const)(
    "forbids %s from viewing a wallet",
    async (role) => {
      const user = {
        id: "user-1",
        name: "Wrong Role",
        email: `user@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
        role,
        active: true,
      };
      const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
      const getOwnWallet = vi.fn();

      server = createApp(auth, { finance: { getOwnWallet } }).listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };

      const response = await fetch(`http://127.0.0.1:${address.port}/api/finance/wallet`);

      expect(response.status).toBe(403);
      expect(getOwnWallet).not.toHaveBeenCalled();
    },
  );

  it("rejects unauthenticated wallet requests", async () => {
    const auth = { api: { getSession: async () => null } } as unknown as Auth;
    const getOwnWallet = vi.fn();

    server = createApp(auth, { finance: { getOwnWallet } }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(`http://127.0.0.1:${address.port}/api/finance/wallet`);

    expect(response.status).toBe(401);
    expect(getOwnWallet).not.toHaveBeenCalled();
  });

  it("allows advising student to view their own extra-hours requests", async () => {
    const user = {
      id: "student-1",
      name: "Advising Student",
      email: "advising@student.guc.edu.eg",
      role: "advising-student" as const,
      active: true,
    };
    const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
    const getOwnExtraHoursRequests = vi.fn().mockResolvedValue([
      {
        id: "req-1",
        studentUserId: "student-1",
        studentId: "64-10002",
        academicTermId: "winter-2026",
        requestedHours: 3,
        courses: [],
        totalCost: 3000,
        coordinatorDecision: "approved",
        coordinatorNote: "",
        status: "Awaiting Payment Choice",
        settlementOption: "none",
        settlementStatus: "unsettled",
        deferredChargeId: null,
        activatedAt: null,
        confirmedAt: null,
        createdAt: "2026-10-19T00:00:00.000Z",
        updatedAt: "2026-10-19T00:00:00.000Z",
      },
    ]);

    server = createApp(auth, { finance: { getOwnExtraHoursRequests } }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/finance/extra-hours/requests`,
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].id).toBe("req-1");
    expect(getOwnExtraHoursRequests).toHaveBeenCalledWith("student-1");
  });

  it("allows advising student to view their own deferred charges", async () => {
    const user = {
      id: "student-1",
      name: "Advising Student",
      email: "advising@student.guc.edu.eg",
      role: "advising-student" as const,
      active: true,
    };
    const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
    const getOwnDeferredCharges = vi.fn().mockResolvedValue([
      {
        id: "def-1",
        studentUserId: "student-1",
        studentId: "64-10002",
        extraHoursRequestId: "req-1",
        reference: "DEF-2026-001",
        academicTermId: "winter-2026",
        installmentName: "Next University Installment",
        amount: 3000,
        currency: "EGP",
        status: "outstanding",
        confirmedAt: "2026-10-19T00:00:00.000Z",
        createdAt: "2026-10-19T00:00:00.000Z",
      },
    ]);

    server = createApp(auth, { finance: { getOwnDeferredCharges } }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(`http://127.0.0.1:${address.port}/api/finance/deferred-charges`);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].reference).toBe("DEF-2026-001");
    expect(getOwnDeferredCharges).toHaveBeenCalledWith("student-1");
  });
});
