import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { AcademicTermView, CreateTermInput } from "./contract.js";
import { DuplicateTermError } from "./service.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

const validTerm: CreateTermInput = {
  name: "Winter 2027",
  academicYear: "2027/2028",
  season: "winter",
  startsAt: "2027-09-18T21:00:00Z",
  endsAt: "2028-01-31T22:00:00Z",
  teachingStartsAt: "2027-09-25T21:00:00Z",
  teachingEndsAt: "2028-01-14T22:00:00Z",
  advisingDeadline: "2027-10-15T20:59:59Z",
  swapDeadline: "2027-10-10T20:59:59Z",
};
const created: AcademicTermView = {
  id: "c31000000000000000000099",
  timezone: "Africa/Cairo",
  ...validTerm,
  startsAt: "2027-09-18T21:00:00.000Z",
  endsAt: "2028-01-31T22:00:00.000Z",
  teachingStartsAt: "2027-09-25T21:00:00.000Z",
  teachingEndsAt: "2028-01-14T22:00:00.000Z",
  advisingDeadline: "2027-10-15T20:59:59.000Z",
  swapDeadline: "2027-10-10T20:59:59.000Z",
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
  const terms = { createTerm: vi.fn(async () => created) };
  server = createApp(auth, { terms }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/terms`;
  const post = (body: unknown, origin: string | null = "http://localhost:5173") =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
      body: JSON.stringify(body),
    });
  return { terms, url, post };
}

describe("academic term creation (REQ-16)", () => {
  it("lets an administrator create a term with all six dates", async () => {
    const { terms, post } = await start(user("administrator"));
    const response = await post(validTerm);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(created);
    expect(terms.createTerm).toHaveBeenCalledWith(validTerm);
  });

  it.each([null, user("administrator", false)])(
    "rejects unauthenticated or inactive callers",
    async (sessionUser) => {
      const { terms, post } = await start(sessionUser);
      expect((await post(validTerm)).status).toBe(401);
      expect(terms.createTerm).not.toHaveBeenCalled();
    },
  );

  it.each(["normal-student", "advising-student", "advisor", "coordinator"])(
    "forbids %s from creating terms",
    async (role) => {
      const { terms, post } = await start(user(role));
      expect((await post(validTerm)).status).toBe(403);
      expect(terms.createTerm).not.toHaveBeenCalled();
    },
  );

  it("rejects writes from untrusted origins", async () => {
    const { terms, post } = await start(user("administrator"));
    expect((await post(validTerm, null)).status).toBe(403);
    expect((await post(validTerm, "https://untrusted.example")).status).toBe(403);
    expect(terms.createTerm).not.toHaveBeenCalled();
  });

  it.each([
    "name",
    "academicYear",
    "season",
    "startsAt",
    "endsAt",
    "teachingStartsAt",
    "teachingEndsAt",
    "advisingDeadline",
    "swapDeadline",
  ] as const)("requires %s", async (field) => {
    const { terms, post } = await start(user("administrator"));
    const { [field]: _omitted, ...body } = validTerm;
    expect((await post(body)).status).toBe(400);
    expect(terms.createTerm).not.toHaveBeenCalled();
  });

  it.each([
    [{ startsAt: "not-a-date" }, undefined],
    [{ advisingDeadline: "2027-13-40T00:00:00Z" }, undefined],
    [{ swapDeadline: "2027-10-10" }, undefined],
    [{ academicYear: "2027/2029" }, "Academic year must span two consecutive years."],
    [{ season: "autumn" }, undefined],
    [{ endsAt: validTerm.startsAt }, "The term must start before it ends."],
    [{ startsAt: "2028-02-01T00:00:00Z" }, "The term must start before it ends."],
    [{ teachingEndsAt: validTerm.teachingStartsAt }, "Teaching must start before it ends."],
    [{ teachingStartsAt: "2028-01-20T00:00:00Z" }, "Teaching must start before it ends."],
    [{ teachingStartsAt: "2027-09-01T00:00:00Z" }, "Teaching dates must fall within the term."],
  ])("rejects invalid term data %o", async (override, message) => {
    const { terms, post } = await start(user("administrator"));
    const response = await post({ ...validTerm, ...override });
    expect(response.status).toBe(400);
    if (message) expect(await response.json()).toEqual({ message });
    expect(terms.createTerm).not.toHaveBeenCalled();
  });

  it("reports a duplicate academic year and season as a conflict", async () => {
    const { terms, post } = await start(user("administrator"));
    terms.createTerm.mockRejectedValueOnce(new DuplicateTermError());
    const response = await post(validTerm);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      message: "A term already exists for this academic year and season.",
    });
  });

  it("exposes only term creation", async () => {
    const { url } = await start(user("administrator"));
    expect((await fetch(url)).status).toBe(404);
    for (const method of ["GET", "PATCH", "PUT", "DELETE"])
      expect(
        (
          await fetch(`${url}/${created.id}`, {
            method,
            headers: { Origin: "http://localhost:5173" },
          })
        ).status,
      ).toBe(404);
  });
});
