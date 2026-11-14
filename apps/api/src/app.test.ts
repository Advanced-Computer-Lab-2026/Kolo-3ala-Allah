import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import type { Auth } from "./infrastructure/auth.js";
import { requestLocal as fetch } from "./test-utils/local-http.js";

let server: Server | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

async function start(fail = false) {
  const auth = {
    api: {
      getSession: async () => {
        if (fail) throw new Error("private database details");
        return null;
      },
    },
  } as unknown as Auth;
  const app = createApp(auth);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

describe("API request errors", () => {
  it("returns 400 for malformed JSON before a mutation can run", async () => {
    const url = await start();
    const response = await fetch(`${url}/api/courses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Request body must be valid JSON." });
  });

  it("preserves the request-size limit", async () => {
    const url = await start();
    const response = await fetch(`${url}/api/courses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: "x".repeat(110_000) }),
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ message: "Request is too large." });
  });

  it("keeps unexpected service errors private", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const url = await start(true);
    const response = await fetch(`${url}/api/accounts/profile`);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      message: "The service is unavailable. Please try again.",
    });
  });
});
