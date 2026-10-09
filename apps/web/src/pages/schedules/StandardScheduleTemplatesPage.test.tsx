// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StandardScheduleTemplatesPage } from "./StandardScheduleTemplatesPage";
import { offeringGroups, selectOfferingGroup } from "./standard-template-form";
import type { StandardTemplateOffering, StandardScheduleTemplate } from "./queries";

const { get, put, account } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), account: vi.fn() }));
vi.mock("../../shared/api/client", () => ({ apiClient: { GET: get, PUT: put } }));
vi.mock("../accounts/session", () => ({ useAccount: account }));

const slot = {
  id: "lecture-1-1",
  component: "lecture" as const,
  groupNumber: "1",
  sessionNumber: 1,
  day: 0,
  startTime: "08:30",
  endTime: "10:00",
  room: "C1",
  instructor: "Dr. Smith",
  maximumCapacity: 100,
  assignedStudentCount: 10,
  remainingCapacity: 90,
};
const offering: StandardTemplateOffering = {
  id: "offering-1",
  academicTermId: "term-1",
  academicTerm: null,
  course: {
    code: "CSEN 601",
    name: "Architecture",
    creditHours: 6,
    courseType: "core",
    faculty: "MET",
  },
  revision: 3,
  published: true,
  slotCount: 5,
  maximumCapacity: 500,
  assignedStudentCount: 50,
  remainingCapacity: 450,
  instructors: ["Dr. Smith"],
  eligibleGroups: [{ major: "CS", semester: 6 }],
  slots: [
    slot,
    { ...slot, id: "lecture-1-2", sessionNumber: 2, day: 1 },
    { ...slot, id: "lecture-2-1", groupNumber: "2", day: 2 },
    { ...slot, id: "lecture-2-2", groupNumber: "2", sessionNumber: 2, day: 3 },
    { ...slot, id: "tutorial-1-1", component: "tutorial", day: 4 },
  ],
};
const template: StandardScheduleTemplate = {
  id: "template-1",
  academicTermId: "term-1",
  major: "CS",
  semester: 6,
  groupNumber: "2",
  published: true,
  updatedAt: "2026-10-09T10:00:00.000Z",
  assignments: [
    {
      courseCode: "CSEN 601",
      offeringRevision: 3,
      slotIds: ["lecture-1-1", "lecture-1-2", "tutorial-1-1"],
    },
  ],
};
const success = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });

let cache: QueryClient;
beforeEach(() => {
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  get.mockReset();
  put.mockReset();
  account.mockReset();
  account.mockReturnValue({ data: { role: "coordinator" }, isPending: false, isError: false });
  get.mockImplementation(async (path) =>
    success(path.endsWith("/options") ? [offering] : [template]),
  );
  put.mockResolvedValue(success({ ...template, updatedAt: "2026-10-09T11:00:00.000Z" }));
});
afterEach(() => {
  cleanup();
  cache.clear();
});

function show() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <StandardScheduleTemplatesPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
async function selectTemplate() {
  await screen.findByRole("option", { name: /term-1 · CS · Semester 6 · Group 2/ });
  fireEvent.change(screen.getByLabelText("Academic term · Major · Semester · Study group"), {
    target: { value: template.id },
  });
  await screen.findByLabelText("lecture group for CSEN 601");
}

describe("standard template course group selection", () => {
  it("includes every session in the selected group and preserves other components", () => {
    expect(
      offeringGroups(offering, "lecture").map(([group, slots]) => [group, slots.length]),
    ).toEqual([
      ["1", 2],
      ["2", 2],
    ]);
    expect(selectOfferingGroup(template.assignments[0]!, offering, "lecture", "2")).toEqual({
      courseCode: "CSEN 601",
      offeringRevision: 3,
      slotIds: ["tutorial-1-1", "lecture-2-1", "lecture-2-2"],
    });
  });

  it("waits for the account check before redirecting or fetching coordinator data", () => {
    account.mockReturnValue({ isPending: true, isError: false });
    show();
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByText("Standard schedule templates")).toBeNull();
  });

  it("does not fetch templates for other roles", () => {
    account.mockReturnValue({ data: { role: "advisor" }, isPending: false, isError: false });
    show();
    expect(get).not.toHaveBeenCalled();
  });

  it("selects published groups with visible times and submits the selected compound key and snapshot", async () => {
    show();
    await selectTemplate();
    expect(get).toHaveBeenCalledWith("/api/schedules/standard-templates/options", {
      params: { query: { academicTermId: "term-1", major: "CS", semester: 6 } },
    });
    expect(screen.getByRole("option", { name: /Group 2 · Tue 08:30/ }).textContent).toContain(
      "Wed 08:30",
    );
    fireEvent.change(screen.getByLabelText("lecture group for CSEN 601"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    await screen.findByRole("status");
    expect(put).toHaveBeenCalledWith("/api/schedules/standard-templates", {
      body: {
        academicTermId: "term-1",
        major: "CS",
        semester: 6,
        groupNumber: "2",
        expectedUpdatedAt: template.updatedAt,
        assignments: [
          {
            courseCode: "CSEN 601",
            offeringRevision: 3,
            slotIds: ["tutorial-1-1", "lecture-2-1", "lecture-2-2"],
          },
        ],
      },
    });
  });

  it("removes and adds courses without duplicate choices or arbitrary revisions/slot identifiers", async () => {
    show();
    await selectTemplate();
    expect(screen.queryByRole("option", { name: "CSEN 601 · Architecture" })).toBeNull();
    expect(screen.queryByLabelText("Offering revision")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove CSEN 601" }));
    expect(screen.getByRole("button", { name: "Save template" }).hasAttribute("disabled")).toBe(
      true,
    );
    fireEvent.change(screen.getByLabelText("Published course"), { target: { value: "CSEN 601" } });
    fireEvent.click(screen.getByRole("button", { name: "Add course" }));
    expect(screen.getByRole("button", { name: "Save template" }).hasAttribute("disabled")).toBe(
      true,
    );
    fireEvent.change(screen.getByLabelText("lecture group for CSEN 601"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("tutorial group for CSEN 601"), {
      target: { value: "1" },
    });
    expect(screen.getByRole("button", { name: "Save template" }).hasAttribute("disabled")).toBe(
      false,
    );
  });

  it("shows backend validation errors and reloads a fresh template after a stale edit", async () => {
    show();
    await selectTemplate();
    put.mockResolvedValue({
      error: { message: "This template was changed by someone else. Reload it and try again." },
      response: new Response(null, { status: 409 }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    expect((await screen.findByRole("alert")).textContent).toContain("changed by someone else");
    const fresh = {
      ...template,
      updatedAt: "2026-10-09T12:00:00.000Z",
      assignments: [selectOfferingGroup(template.assignments[0]!, offering, "lecture", "2")],
    };
    get.mockImplementation(async (path) =>
      success(path.endsWith("/options") ? [offering] : [fresh]),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reload template" }));
    await waitFor(() =>
      expect((screen.getByLabelText("lecture group for CSEN 601") as HTMLSelectElement).value).toBe(
        "2",
      ),
    );
    expect(screen.queryByRole("alert")).toBeNull();
    put.mockResolvedValue(success(fresh));
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    await screen.findByRole("status");
    expect(put.mock.lastCall![1].body.expectedUpdatedAt).toBe(fresh.updatedAt);
  });

  it("clears the prior template's edits and messages when a different study group is selected", async () => {
    const second = { ...template, id: "template-2", groupNumber: "3", assignments: [] };
    get.mockImplementation(async (path) =>
      success(path.endsWith("/options") ? [offering] : [template, second]),
    );
    show();
    await selectTemplate();
    fireEvent.change(screen.getByLabelText("lecture group for CSEN 601"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Academic term · Major · Semester · Study group"), {
      target: { value: second.id },
    });
    expect(screen.queryByLabelText("lecture group for CSEN 601")).toBeNull();
    expect(screen.getByText("Add a course to begin editing this template.")).toBeTruthy();
  });
});
