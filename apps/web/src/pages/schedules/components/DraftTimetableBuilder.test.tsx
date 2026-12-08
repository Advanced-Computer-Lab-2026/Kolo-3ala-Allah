// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DraftTimetableBuilder } from "./DraftTimetableBuilder";

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock("../../../shared/api/client", () => ({ apiClient: api }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const payload = {
  academicTermId: "term",
  expectedRevision: 2,
  assignments: [{ courseCode: "CSEN 301", offeringRevision: 1, slotIds: ["new"] }],
};
const oldSession = {
  id: "old",
  courseCode: "CSEN 301",
  courseName: "Networks",
  component: "tutorial",
  groupNumber: "1",
  sessionNumber: 1,
  day: 2,
  startTime: "10:00",
  endTime: "12:00",
  room: "Cairo Lab",
  instructor: null,
};
const ready = {
  status: "ready",
  apply: payload,
  movedSessions: [oldSession],
  sessions: [{ ...oldSession, id: "new", day: 3, groupNumber: "2" }],
  preferences: [{ label: "Thursday off", met: true }],
  searchLimited: false,
};

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DraftTimetableBuilder studentId="student" revision={2} disabled={false} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Build timetable" }));
  return client;
}

describe("draft timetable builder", () => {
  it("shows the existing move and full preview, then saves only on confirmation", async () => {
    api.GET.mockResolvedValue({ data: ready });
    const updated = { schedule: { revision: 3, blockingIssues: [] } };
    api.POST.mockResolvedValue({ data: updated });
    const client = open();
    await screen.findByRole("heading", { name: "Existing sessions that will move" });
    expect(screen.getByText(/Current time · Tuesday/)).toBeTruthy();
    expect(screen.getByText(/Proposed time · Wednesday/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Wednesday" })).toBeTruthy();
    expect(screen.getByText("Met")).toBeTruthy();
    expect(api.POST).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply timetable" }));
    await screen.findByText(/Timetable applied/);
    expect(api.POST).toHaveBeenCalledWith(expect.stringContaining("draft-timetable-builder"), {
      params: { path: { studentId: "student" } },
      body: payload,
    });
    expect(client.getQueryData(["weekly-schedule", "student"])).toEqual(updated);
  });

  it("shows a blocker with no apply action", async () => {
    api.GET.mockResolvedValue({
      data: { status: "blocked", issues: ["CSEN 301 lab: no available group."] },
    });
    open();
    await screen.findByText("CSEN 301 lab: no available group.");
    expect(screen.queryByRole("button", { name: "Apply timetable" })).toBeNull();
    expect(api.POST).not.toHaveBeenCalled();
  });

  it("requires refreshing a conflicted preview before applying again", async () => {
    api.GET.mockResolvedValue({ data: ready });
    api.POST.mockResolvedValue({ error: { message: "The seat was taken." } });
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Apply timetable" }));
    await screen.findByText(/seat was taken/);
    expect(
      (screen.getByRole("button", { name: "Apply timetable" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Refresh preview" }));
    await waitFor(() => expect(api.GET).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Apply timetable" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
  });
});
