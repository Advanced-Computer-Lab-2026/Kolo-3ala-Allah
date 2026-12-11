import express from "express";
import { describe, expect, it, vi } from "vitest";
import type { AiCaller } from "../../../infrastructure/ai/types.js";
import { isTrustedRequestOrigin } from "../../../infrastructure/request-origin.js";
import * as internalDispatch from "./internal-dispatch.js";
import { dispatchInternalApiRequest } from "./internal-dispatch.js";
import {
  discoverOperationsForRole,
  findAllowedOperation,
  getChronosOperationCatalog,
} from "./operation-catalog.js";
import { offeringTermQuerySchema } from "../../offerings/contract.js";
import { buildToolsForCaller } from "./registry.js";

function createTestExpressApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/accounts/profile", (req, res) => {
    res.json({
      cookie: req.headers.cookie ?? null,
      origin: req.get("origin") ?? null,
      trustedOrigin: isTrustedRequestOrigin(req.get("origin")),
    });
  });

  app.get("/api/accounts/students", (req, res) => {
    res.json({
      search: req.query.search ?? null,
      studentType: req.query.studentType ?? null,
      students: [{ id: "stu-1", name: "Nour Hassan" }],
    });
  });

  app.patch("/api/accounts/users/:id/status", (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    res.json({
      id: req.params.id,
      active: req.body?.active,
      cookie: req.headers.cookie ?? null,
    });
  });

  app.get("/api/notifications", (_req, res) => {
    res.status(401).json({ message: "Authentication required." });
  });

  return app;
}

describe("internal-dispatch", () => {
  it("dispatches GET with query params, cookie header, and default trusted origin against Express 5", async () => {
    const app = createTestExpressApp();
    const res = await dispatchInternalApiRequest(app, {
      method: "GET",
      path: "/api/accounts/profile",
      context: { cookieHeader: "better-auth.session_token=test-token" },
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
    expect(res.data).toEqual({
      cookie: "better-auth.session_token=test-token",
      origin: "http://localhost:5173",
      trustedOrigin: true,
    });
  });

  it("forwards query params cleanly", async () => {
    const app = createTestExpressApp();
    const res = await dispatchInternalApiRequest(app, {
      method: "GET",
      path: "/api/accounts/students",
      query: { search: "Nour", studentType: "advising-student", ignored: undefined },
      context: { cookieHeader: "session=abc" },
    });

    expect(res.ok).toBe(true);
    expect(res.data).toEqual({
      search: "Nour",
      studentType: "advising-student",
      students: [{ id: "stu-1", name: "Nour Hassan" }],
    });
  });

  it("parses JSON body with express.json() and forwards explicit Origin header", async () => {
    const app = createTestExpressApp();
    const res = await dispatchInternalApiRequest(app, {
      method: "PATCH",
      path: "/api/accounts/users/usr-42/status",
      body: { active: false },
      context: {
        cookieHeader: "better-auth.session_token=admin-token",
        origin: "http://localhost:5173",
      },
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
    expect(res.data).toEqual({
      id: "usr-42",
      active: false,
      cookie: "better-auth.session_token=admin-token",
    });
  });

  it("returns ok: false with status and JSON error body on 4xx responses", async () => {
    const app = createTestExpressApp();
    const res = await dispatchInternalApiRequest(app, {
      method: "GET",
      path: "/api/notifications",
      context: {},
    });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
    expect(res.data).toEqual({ message: "Authentication required." });
  });

  it("blocks forbidden paths including /api/auth/*, /api/ai/*, webhook, oauth callback, and traversal", async () => {
    const app = createTestExpressApp();
    const forbiddenPaths = [
      "/api/auth/sign-in/email",
      "/api/auth/sign-out",
      "/api/ai/chat",
      "/api/ai/conversations",
      "/api/finance/stripe/webhook",
      "/api/calendar/google/callback",
      "/api/accounts/../auth/sign-out",
      "/not-api/secret",
    ];

    for (const path of forbiddenPaths) {
      await expect(
        dispatchInternalApiRequest(app, {
          method: "POST",
          path,
          context: { cookieHeader: "session=abc" },
        }),
      ).rejects.toThrow();
    }
  });
});

describe("operation-catalog", () => {
  it("excludes internal and callback routes and maps all included routes", () => {
    const catalog = getChronosOperationCatalog();
    expect(catalog.length).toBeGreaterThan(80);

    for (const op of catalog) {
      expect(op.path.startsWith("/api/auth")).toBe(false);
      expect(op.path.startsWith("/api/ai")).toBe(false);
      expect(op.path).not.toBe("/api/finance/extra-hours/sync-checkout");
      expect(op.path).not.toBe("/api/finance/stripe/webhook");
      expect(op.path).not.toBe("/api/calendar/google/callback");
      expect(op.path).not.toBe("/api/health");
      expect(op.allowedRoles.length, `${op.method} ${op.path}`).toBeGreaterThan(0);
      expect(typeof op.chatExecutable, `${op.method} ${op.path}`).toBe("boolean");
    }
  });

  it("keeps the timetable builder preview and confirmation in the advising UI", () => {
    const path = "/api/schedules/students/{studentId}/draft-timetable-builder";
    const operations = getChronosOperationCatalog().filter((operation) => operation.path === path);
    expect(operations.map(({ method }) => method).sort()).toEqual(["GET", "POST"]);
    for (const operation of operations) {
      expect(operation.allowedRoles).toEqual(["advisor", "coordinator"]);
      expect(operation.chatExecutable).toBe(false);
      expect(
        findAllowedOperation(
          "advisor",
          operation.method,
          path.replace("{studentId}", "507f1f77bcf86cd799439011"),
        ),
      ).toBeNull();
    }
  });

  it("keeps marketplace mutations role-mapped but not chatbot-executable", () => {
    const catalog = getChronosOperationCatalog();
    const confirm = catalog.find(
      (op) => op.method === "POST" && op.path === "/api/requests/marketplace/matches/{id}/confirm",
    );
    const decline = catalog.find(
      (op) => op.method === "POST" && op.path === "/api/requests/marketplace/matches/{id}/decline",
    );
    const scan = catalog.find(
      (op) => op.method === "POST" && op.path === "/api/requests/marketplace/scan",
    );
    const mine = catalog.find(
      (op) => op.method === "GET" && op.path === "/api/requests/marketplace/matches/mine",
    );
    expect(confirm?.allowedRoles).toEqual(["normal-student"]);
    expect(decline?.allowedRoles).toEqual(["normal-student"]);
    expect(scan?.allowedRoles).toEqual(["normal-student"]);
    expect(confirm?.chatExecutable).toBe(false);
    expect(decline?.chatExecutable).toBe(false);
    expect(scan?.chatExecutable).toBe(false);
    expect(mine?.chatExecutable).toBe(true);

    expect(
      findAllowedOperation(
        "normal-student",
        "POST",
        "/api/requests/marketplace/matches/507f1f77bcf86cd799439011/confirm",
      ),
    ).toBeNull();
    expect(
      findAllowedOperation(
        "normal-student",
        "POST",
        "/api/requests/marketplace/matches/507f1f77bcf86cd799439011/decline",
      ),
    ).toBeNull();
    expect(
      findAllowedOperation("normal-student", "POST", "/api/requests/marketplace/scan"),
    ).toBeNull();
    expect(
      findAllowedOperation("normal-student", "GET", "/api/requests/marketplace/matches/mine"),
    ).not.toBeNull();

    const discovered = discoverOperationsForRole("normal-student", {
      query: "marketplace confirm decline scan",
      limit: 50,
    });
    expect(
      discovered.some(
        (op) =>
          op.path.includes("/marketplace/") &&
          (op.path.endsWith("/confirm") ||
            op.path.endsWith("/decline") ||
            op.path.endsWith("/scan")),
      ),
    ).toBe(false);
  });

  it("enforces strict role-based filtering and concrete path matching", () => {
    // normal-student cannot discover or execute staff/admin endpoints
    expect(
      findAllowedOperation("normal-student", "PATCH", "/api/accounts/users/123/status"),
    ).toBeNull();
    expect(findAllowedOperation("normal-student", "GET", "/api/schedules/pending-work")).toBeNull();
    expect(findAllowedOperation("normal-student", "GET", "/api/accounts/students")).toBeNull();

    // advisor cannot execute admin-only account status or course deletion
    expect(findAllowedOperation("advisor", "PATCH", "/api/accounts/users/123/status")).toBeNull();
    expect(findAllowedOperation("advisor", "DELETE", "/api/courses/crs-1")).toBeNull();
    expect(findAllowedOperation("advisor", "POST", "/api/terms")).toBeNull();
    expect(findAllowedOperation("advisor", "GET", "/api/schedules/pending-work")).toBeNull();

    // administrator can execute admin endpoints
    const adminStatusOp = findAllowedOperation(
      "administrator",
      "PATCH",
      "/api/accounts/users/123/status",
    );
    expect(adminStatusOp?.path).toBe("/api/accounts/users/{id}/status");
    expect(adminStatusOp?.requirementIds).toContain(10);

    // static segment /mine takes precedence over /{id}
    const studentMineOp = findAllowedOperation(
      "advising-student",
      "GET",
      "/api/requests/slot-change-requests/mine",
    );
    expect(studentMineOp?.path).toBe("/api/requests/slot-change-requests/mine");
    expect(
      findAllowedOperation("advising-student", "GET", "/api/requests/slot-change-requests/req-99"),
    ).toBeNull();
  });

  it("resolves requirement numbers (REQ-4, 6, 10, 18, 40, 77, 83, 102, 113, 122) to real Chronos endpoints", () => {
    const cases: Array<{
      reqId: number;
      role: AiCaller["role"];
      expectedMethod: string;
      expectedPath: string;
    }> = [
      {
        reqId: 4,
        role: "normal-student",
        expectedMethod: "GET",
        expectedPath: "/api/accounts/profile",
      },
      {
        reqId: 6,
        role: "coordinator",
        expectedMethod: "GET",
        expectedPath: "/api/accounts/students",
      },
      {
        reqId: 10,
        role: "administrator",
        expectedMethod: "PATCH",
        expectedPath: "/api/accounts/users/{id}/status",
      },
      { reqId: 18, role: "administrator", expectedMethod: "POST", expectedPath: "/api/courses" },
      {
        reqId: 40,
        role: "advising-student",
        expectedMethod: "POST",
        expectedPath: "/api/requests/slot-change-requests",
      },
      {
        reqId: 77,
        role: "advisor",
        expectedMethod: "PUT",
        expectedPath: "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
      },
      {
        reqId: 83,
        role: "advisor",
        expectedMethod: "POST",
        expectedPath: "/api/finance/extra-hours",
      },
      {
        reqId: 102,
        role: "administrator",
        expectedMethod: "POST",
        expectedPath: "/api/finance/extra-hours/financial-records/{requestId}/reversal",
      },
      {
        reqId: 113,
        role: "coordinator",
        expectedMethod: "POST",
        expectedPath: "/api/graduation/plans/{planId}/decision",
      },
      {
        reqId: 122,
        role: "coordinator",
        expectedMethod: "GET",
        expectedPath: "/api/schedules/pending-work",
      },
    ];

    for (const c of cases) {
      const ops = discoverOperationsForRole(c.role, { requirementId: c.reqId });
      expect(
        ops.some((op) => op.method === c.expectedMethod && op.path === c.expectedPath),
        `Expected REQ-${c.reqId} for ${c.role} to include ${c.expectedMethod} ${c.expectedPath}`,
      ).toBe(true);
    }
  });
});

describe("tool registry", () => {
  it("filters curated tools strictly by role and executes allowlisted operations end-to-end", async () => {
    const app = createTestExpressApp();
    const lookupRequirement = vi.fn((id: number, role: AiCaller["role"]) => ({
      id,
      role,
      title: `Requirement ${id}`,
    }));

    const studentCaller: AiCaller = {
      id: "stu-1",
      role: "normal-student",
      email: "nour@student.guc.edu.eg",
      name: "Nour",
    };

    const studentTools = buildToolsForCaller(studentCaller, {
      app,
      requestContext: { cookieHeader: "session=student" },
      lookupRequirement,
    });
    const studentToolNames = studentTools.map((t) => t.name);

    expect(studentToolNames).toContain("get_my_profile");
    expect(studentToolNames).toContain("list_swap_destinations");
    expect(studentToolNames).not.toContain("set_user_account_status");
    expect(studentToolNames).not.toContain("list_pending_work");
    expect(studentToolNames).not.toContain("get_my_wallet");

    // Student cannot use execute_chronos_operation to call an admin endpoint
    const execTool = studentTools.find((t) => t.name === "execute_chronos_operation")!;
    const blocked = await execTool.execute(
      { method: "PATCH", path: "/api/accounts/users/usr-42/status", body: { active: false } },
      { caller: studentCaller },
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain("not permitted");

    // Marketplace mutations cannot be resolved or executed through the chatbot,
    // including concrete match IDs and alternate operation identifiers.
    const marketplaceMutations = [
      {
        method: "POST",
        path: "/api/requests/marketplace/matches/507f1f77bcf86cd799439011/confirm",
      },
      {
        method: "POST",
        path: "/api/requests/marketplace/matches/507f1f77bcf86cd799439011/decline",
      },
      { method: "POST", path: "/api/requests/marketplace/scan" },
      {
        method: "post",
        path: "/api/requests/marketplace/matches/507f1f77bcf86cd799439011/confirm/",
      },
    ] as const;
    const dispatchSpy = vi.spyOn(internalDispatch, "dispatchInternalApiRequest");
    for (const attempt of marketplaceMutations) {
      dispatchSpy.mockClear();
      const result = await execTool.execute(
        { method: attempt.method, path: attempt.path, body: {} },
        { caller: studentCaller },
      );
      expect(result.ok, `${attempt.method} ${attempt.path}`).toBe(false);
      expect(result.error).toMatch(/not permitted|not chatbot-executable|does not exist/i);
      expect(dispatchSpy, `${attempt.method} ${attempt.path}`).not.toHaveBeenCalled();
    }
    dispatchSpy.mockRestore();

    // Administrator can execute PATCH /api/accounts/users/:id/status via both curated and universal tool
    const adminCaller: AiCaller = {
      id: "adm-1",
      role: "administrator",
      email: "admin@guc.edu.eg",
      name: "Admin",
    };
    const adminTools = buildToolsForCaller(adminCaller, {
      app,
      requestContext: { cookieHeader: "session=admin" },
      lookupRequirement,
    });

    const statusTool = adminTools.find((t) => t.name === "set_user_account_status")!;
    const result = await statusTool.execute(
      { userId: "usr-42", active: true },
      { caller: adminCaller },
    );
    expect(result.ok).toBe(true);
    expect(result.data).toEqual({
      id: "usr-42",
      active: true,
      cookie: "session=admin",
    });

    // lookup_requirement returns requirement info + matching role-scoped operations
    const lookupTool = adminTools.find((t) => t.name === "lookup_requirement")!;
    const req10 = await lookupTool.execute({ requirementId: 10 }, { caller: adminCaller });
    expect(req10.ok).toBe(true);
    expect(lookupRequirement).toHaveBeenCalledWith(10, "administrator");
    expect(
      (req10.data as { matchingOperations: Array<{ path: string }> }).matchingOperations,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "/api/accounts/users/{id}/status" }),
      ]),
    );
  });
});

describe("list_offerings tool", () => {
  it("sends the academic term ID the offerings route requires", async () => {
    const app = express();
    app.get("/api/offerings", (req, res) => {
      const parsed = offeringTermQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({ message: "Invalid academic term identifier." });
        return;
      }
      res.json([{ academicTermId: parsed.data.academicTermId }]);
    });
    const caller: AiCaller = {
      id: "adm-1",
      role: "administrator",
      email: "admin@guc.edu.eg",
      name: "Admin",
    };
    const tool = buildToolsForCaller(caller, {
      app,
      requestContext: {},
      lookupRequirement: () => undefined,
    }).find((entry) => entry.name === "list_offerings")!;

    expect(tool.parametersJsonSchema).toMatchObject({ required: ["academicTermId"] });
    const termId = "507f1f77bcf86cd799439011";
    const result = await tool.execute({ academicTermId: termId }, { caller });
    expect(result).toMatchObject({ ok: true, data: [{ academicTermId: termId }] });
  });
});
