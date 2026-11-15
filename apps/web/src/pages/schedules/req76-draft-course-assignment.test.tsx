// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssignDraftCourseSlots } from "./components/AssignDraftCourseSlots";
import type { ComponentProps } from "react";

const api = vi.hoisted(() => ({ POST: vi.fn() }));
vi.mock("../../shared/api/client", () => ({ apiClient: api }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const offering: ComponentProps<typeof AssignDraftCourseSlots>["offering"] = {
  id: "offering",
  academicTermId: "term",
  academicTerm: null,
  course: {
    code: "CSEN 501",
    name: "Fictional course",
    creditHours: 4,
    courseType: "core",
    faculty: "MET",
  },
  revision: 3,
  published: true,
  instructors: [],
  eligibleGroups: [],
  slotCount: 5,
  maximumCapacity: 10,
  assignedStudentCount: 0,
  remainingCapacity: 10,
  slots: ["lecture", "tutorial", "tutorial", "lab", "lab"].map((component, i) => ({
    id: `slot-${i}`,
    component: component as "lecture" | "tutorial" | "lab",
    groupNumber: i === 4 ? "2" : "1",
    sessionNumber: i === 2 ? 2 : 1,
    day: i,
    startTime: "08:30",
    endTime: "10:30",
    room: "C1",
    instructor: null,
    maximumCapacity: 10,
    assignedStudentCount: i === 4 ? 10 : 0,
    remainingCapacity: i === 4 ? 0 : 10,
  })),
};
function setup(assigned = false) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AssignDraftCourseSlots
        studentId="student"
        revision={7}
        offering={offering}
        assigned={assigned}
      />
    </QueryClientProvider>,
  );
  return client;
}
function choose() {
  for (const component of ["lecture", "tutorial", "lab"])
    fireEvent.change(screen.getByLabelText(`${component} group`), { target: { value: "1" } });
}
describe("REQ-76 course assignment interaction", () => {
  it("assigns complete multi-meeting groups with both revisions and refreshes the schedule", async () => {
    const updated = { schedule: { revision: 8 } };
    api.POST.mockResolvedValue({ data: updated, response: { ok: true } });
    const client = setup();
    expect(
      (screen.getByRole("button", { name: "Assign course slots" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("option", { name: "Group 2 · Full" }) as HTMLOptionElement).disabled,
    ).toBe(true);
    choose();
    fireEvent.click(screen.getByRole("button", { name: "Assign course slots" }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith(expect.stringContaining("/slots"), {
        params: { path: { studentId: "student", courseCode: "CSEN 501" } },
        body: {
          expectedRevision: 7,
          offeringRevision: 3,
          slotIds: ["slot-0", "slot-1", "slot-2", "slot-3"],
        },
      }),
    );
    await waitFor(() =>
      expect(client.getQueryData(["weekly-schedule", "student"])).toEqual(updated),
    );
  });
  it("keeps the form available with an actionable capacity failure", async () => {
    api.POST.mockResolvedValue({
      error: { message: "No seat is available." },
      response: { ok: false },
    });
    setup();
    choose();
    fireEvent.click(screen.getByRole("button", { name: "Assign course slots" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("No seat is available."),
    );
    expect(
      (screen.getByRole("button", { name: "Assign course slots" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
  it("disables selectors and duplicate submission while assignment is pending", async () => {
    let finish!: (result: unknown) => void;
    api.POST.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    setup();
    choose();
    fireEvent.click(screen.getByRole("button", { name: "Assign course slots" }));
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Assigning slots…" }) as HTMLButtonElement).disabled,
      ).toBe(true),
    );
    expect((screen.getByRole("group") as HTMLFieldSetElement).disabled).toBe(true);
    finish({ data: {}, response: { ok: true } });
    await waitFor(() => expect(screen.queryByText("Assigning slots…")).toBeNull());
  });
  it("does not offer initial assignment for an already assigned course", () => {
    setup(true);
    expect(screen.queryByRole("button", { name: "Assign course slots" })).toBeNull();
    expect(screen.getByText("This course already has assigned slots.")).toBeTruthy();
  });
});
