import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import type { OfferingDetailView, OfferingListItemView } from "./contract.js";

let server: Server | undefined;
afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
});

const termId = "c31000000000000000000001";
const offeringId = "c31000000000000000000023";

const listItem: OfferingListItemView = {
  id: offeringId,
  academicTermId: termId,
  course: {
    code: "CSEN 501",
    name: "Computer Networks",
    creditHours: 4,
    courseType: "core",
    faculty: "MET",
  },
  revision: 2,
  published: true,
  slotCount: 2,
  maximumCapacity: 80,
  assignedStudentCount: 35,
  remainingCapacity: 45,
};

const detail: OfferingDetailView = {
  ...listItem,
  instructors: ["Dr. Networks"],
  eligibleGroups: [{ major: "CS", semester: 5 }],
  slots: [
    {
      id: "lecture-1-1",
      component: "lecture",
      groupNumber: "1",
      sessionNumber: 1,
      day: 0,
      startTime: "08:30",
      endTime: "10:30",
      room: "C1.101",
      instructor: "Dr. Networks",
      maximumCapacity: 40,
      assignedStudentCount: 15,
      remainingCapacity: 25,
    },
    {
      id: "tutorial-1-1",
      component: "tutorial",
      groupNumber: "1",
      sessionNumber: 1,
      day: 2,
      startTime: "10:45",
      endTime: "12:45",
      room: "C1.102",
      instructor: null,
      maximumCapacity: 40,
      assignedStudentCount: 20,
      remainingCapacity: 20,
    },
  ],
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
  const offerings = {
    listOfferingsForTerm: vi.fn(async () => [listItem]),
    getOfferingById: vi.fn(async (): Promise<OfferingDetailView | null> => detail),
  };
  server = createApp(auth, { offerings }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  return {
    offerings,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}/api/offerings`,
  };
}

describe("course offerings HTTP boundary (REQ-23)", () => {
  it("lets administrators list offerings for a term with computed capacity", async () => {
    const { offerings, url } = await start(user("administrator"));
    const response = await fetch(`${url}?academicTermId=${termId}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([listItem]);
    expect(offerings.listOfferingsForTerm).toHaveBeenCalledWith(termId);
  });

  it("returns an empty list for a term with no offerings", async () => {
    const { offerings, url } = await start(user("administrator"));
    offerings.listOfferingsForTerm.mockResolvedValueOnce([]);
    const response = await fetch(`${url}?academicTermId=${termId}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it("lets administrators view one offering with all slot information", async () => {
    const { offerings, url } = await start(user("administrator"));
    const response = await fetch(`${url}/${offeringId}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(detail);
    expect(offerings.getOfferingById).toHaveBeenCalledWith(offeringId);
  });

  it.each([null, user("administrator", false)])(
    "rejects unauthenticated or inactive callers",
    async (sessionUser) => {
      const { offerings, url } = await start(sessionUser);
      expect((await fetch(`${url}?academicTermId=${termId}`)).status).toBe(401);
      expect((await fetch(`${url}/${offeringId}`)).status).toBe(401);
      expect(offerings.listOfferingsForTerm).not.toHaveBeenCalled();
      expect(offerings.getOfferingById).not.toHaveBeenCalled();
    },
  );

  it.each(["normal-student", "advising-student", "advisor", "coordinator"])(
    "forbids %s from viewing offerings",
    async (role) => {
      const { offerings, url } = await start(user(role));
      expect((await fetch(`${url}?academicTermId=${termId}`)).status).toBe(403);
      expect((await fetch(`${url}/${offeringId}`)).status).toBe(403);
      expect(offerings.listOfferingsForTerm).not.toHaveBeenCalled();
      expect(offerings.getOfferingById).not.toHaveBeenCalled();
    },
  );

  it("validates offering query and path identifiers", async () => {
    const { offerings, url } = await start(user("administrator"));
    expect((await fetch(`${url}?academicTermId=invalid`)).status).toBe(400);
    expect((await fetch(url)).status).toBe(400);
    expect((await fetch(`${url}/invalid`)).status).toBe(400);
    expect(offerings.listOfferingsForTerm).not.toHaveBeenCalled();
    expect(offerings.getOfferingById).not.toHaveBeenCalled();
  });

  it("returns not found when an offering does not exist", async () => {
    const { offerings, url } = await start(user("administrator"));
    offerings.getOfferingById.mockResolvedValueOnce(null);
    const response = await fetch(`${url}/${offeringId}`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Course offering not found." });
  });
});
