import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import type { Auth } from "../../infrastructure/auth.js";

const student = {
  id: "student-1",
  name: "Salma",
  email: "salma@student.guc.edu.eg",
  role: "normal-student",
  active: true,
};
const administrator = {
  id: "admin-1",
  name: "Mona",
  email: "mona@guc.edu.eg",
  role: "administrator",
  active: true,
};

describe("Chronos MCP over Streamable HTTP", () => {
  const clients: Client[] = [];
  const getOwnProfile = vi.fn();
  let server: ReturnType<typeof createServer>;
  let endpoint: URL;
  let studentSessionActive: boolean;

  beforeEach(async () => {
    studentSessionActive = true;
    getOwnProfile.mockReset().mockImplementation(async ({ id }) => ({ id }));
    const auth = {
      api: {
        getSession: async ({ headers }: { headers: Headers }) => {
          switch (headers.get("cookie")) {
            case "session=student":
              return studentSessionActive ? { user: student } : null;
            case "session=administrator":
              return { user: administrator };
            case "session=inactive":
              return { user: { ...student, active: false } };
            default:
              return null;
          }
        },
      },
    } as unknown as Auth;

    server = createServer(createApp(auth, { profiles: { getOwnProfile } }));
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    endpoint = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai/mcp`);
  });

  afterEach(async () => {
    await Promise.all(clients.splice(0).map((client) => client.close()));
    if (server.listening) {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  async function connect(account: string) {
    const client = new Client({ name: "chronos-mcp-test", version: "1.0.0" });
    clients.push(client);
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        requestInit: { headers: { Cookie: `session=${account}` } },
      }),
    );
    return client;
  }

  it("discovers read-only tools by role and executes under each caller's session", async () => {
    const [studentClient, adminClient] = await Promise.all([
      connect("student"),
      connect("administrator"),
    ]);
    expect(studentClient.getServerVersion()?.name).toBe("chronos");
    const [studentList, adminList] = await Promise.all([
      studentClient.listTools(),
      adminClient.listTools(),
    ]);
    expect(studentList.tools.map(({ name }) => name).sort()).toEqual([
      "get_my_course_slots",
      "get_my_profile",
      "get_my_schedule",
    ]);
    expect(adminList.tools.map(({ name }) => name).sort()).toEqual([
      "get_my_profile",
      "list_courses",
      "list_offerings",
      "list_terms",
    ]);
    expect(
      [...studentList.tools, ...adminList.tools].every((tool) => tool.annotations?.readOnlyHint),
    ).toBe(true);

    const [studentResult, adminResult] = await Promise.all([
      studentClient.callTool({ name: "get_my_profile" }),
      adminClient.callTool({ name: "get_my_profile" }),
    ]);
    expect(studentResult.structuredContent).toEqual({ data: { id: student.id } });
    expect(adminResult.structuredContent).toEqual({ data: { id: administrator.id } });
    expect(getOwnProfile).toHaveBeenCalledWith(student);
    expect(getOwnProfile).toHaveBeenCalledWith(administrator);
  });

  it("rejects hidden, write, generic dispatch and invalid tool calls", async () => {
    const client = await connect("student");
    for (const name of ["list_terms", "set_user_account_status", "execute_chronos_operation"]) {
      expect(await client.callTool({ name })).toMatchObject({ isError: true });
    }
    expect(
      await client.callTool({ name: "get_my_course_slots", arguments: { courseCode: 123 } }),
    ).toMatchObject({ isError: true });
    expect(
      await client.callTool({ name: "get_my_profile", arguments: { id: administrator.id } }),
    ).toMatchObject({ isError: true });
    expect(getOwnProfile).not.toHaveBeenCalled();
  });

  it("checks authentication on each request and rejects inactive users", async () => {
    await expect(connect("inactive")).rejects.toMatchObject({ code: 401 });
    const client = await connect("student");
    studentSessionActive = false;
    await expect(client.listTools()).rejects.toMatchObject({ code: 401 });
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(response.status).toBe(401);
  });

  it("rejects an untrusted Origin and standalone event streams", async () => {
    const headers = { Cookie: "session=student", Accept: "text/event-stream" };
    const untrusted = await fetch(endpoint, {
      headers: { ...headers, Origin: "https://untrusted.example" },
    });
    expect(untrusted.status).toBe(403);
    const stream = await fetch(endpoint, { headers });
    expect(stream.status).toBe(405);
    expect(stream.headers.get("Allow")).toBe("POST");
  });
});
