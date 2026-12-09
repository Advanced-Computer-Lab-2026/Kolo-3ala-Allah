import express from "express";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { hallRequestsRouter } from "./hall-request-routes.js";
import { hallRequestService } from "./hall-request-service.js";
it("rejects unauthenticated, inactive, student and untrusted-origin requests before invoking hall submission", async () => {
  let user: { id: string; role: string; active: boolean; email: string } | null = null;
  const auth = { api: { getSession: async () => (user ? { user } : null) } } as unknown as Auth;
  const app = express();
  app.use(express.json());
  app.use("/api", hallRequestsRouter(auth));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const submit = vi.spyOn(hallRequestService, "submit");
  const send = (origin = "http://localhost:5173") =>
    fetch(
      `http://127.0.0.1:${(server.address() as { port: number }).port}/api/rooms/hall-requests`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({
          roomId: "a31000000000000000000001",
          startsAt: "2030-01-02T08:00:00Z",
          endsAt: "2030-01-02T09:00:00Z",
          purpose: "Fictional session",
          attendance: 5,
          requestKey: randomUUID(),
        }),
      },
    );
  try {
    expect((await send()).status).toBe(401);
    user = { id: "fictional-user", role: "advisor", active: false, email: "fictional@guc.edu.eg" };
    expect((await send()).status).toBe(401);
    for (const role of ["normal-student", "advising-student"]) {
      user = { ...user, role, active: true, email: "fictional@student.guc.edu.eg" };
      expect((await send()).status).toBe(403);
    }
    user = { ...user, role: "advisor", active: true, email: "fictional@guc.edu.eg" };
    expect((await send("https://untrusted.invalid")).status).toBe(403);
    expect(submit).not.toHaveBeenCalled();
  } finally {
    submit.mockRestore();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
