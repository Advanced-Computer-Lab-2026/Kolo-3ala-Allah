// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scheduleCsv, downloadSchedule, type ProcessedSchedule } from "./export";
import { PrintSchedulePage } from "./PrintSchedulePage";
import { ScheduleExportActions } from "./components/ScheduleExportActions";

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), query: vi.fn() }));
vi.mock("./queries", () => ({
  fetchProcessedSchedule: mocks.fetch,
  useProcessedSchedule: mocks.query,
}));

function fixture(): ProcessedSchedule {
  const session = {
    id: "lecture",
    courseCode: "CSEN 501",
    courseName: 'Data, "Base" I',
    component: "lecture" as const,
    groupNumber: "1",
    sessionNumber: 1,
    day: 0,
    startTime: "08:30",
    endTime: "10:00",
    room: "C1.101",
    instructor: null,
  };
  return {
    student: {
      id: "self",
      fullName: "Nour أحمد",
      studentId: "64-12345",
      studentType: "advising-student",
    },
    availability: "available",
    schedule: {
      id: "schedule",
      revision: 2,
      kind: "advising",
      stage: "processed",
      workflow: { status: "processed", blockingStep: null, updatedAt: "2026-10-01T10:00:00.000Z" },
      groupNumber: "1",
      term: {
        id: "term",
        name: "Winter 2026",
        academicYear: "2026/2027",
        season: "winter",
        timezone: "Africa/Cairo",
      },
      sessions: [
        session,
        {
          ...session,
          id: "lab",
          component: "lab",
          day: 6,
          startTime: "10:15",
          endTime: "11:45",
          room: "Lab 12",
          instructor: "Eng. Omar",
        },
        { ...session, id: "tutorial", component: "tutorial", day: 1 },
      ],
      daysOff: [2, 3, 4, 5],
      blockingIssues: [],
      updatedAt: "2026-10-01T10:00:00.000Z",
    },
  };
}
function mount(element: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:schedule"), revokeObjectURL: vi.fn() }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.stubGlobal("print", vi.fn());
  mocks.query.mockReturnValue({
    data: fixture(),
    isPending: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.fetch.mockResolvedValue(fixture());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("processed schedule CSV", () => {
  it("includes student, term, Cairo time, revision, days off and all session details in weekly order", () => {
    const csv = scheduleCsv(fixture());
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Nour أحمد");
    expect(csv).toContain('"64-12345"');
    expect(csv).toContain('"Africa/Cairo","Revision","2"');
    expect(csv).toContain('"Tuesday, Wednesday, Thursday, Friday"');
    expect(csv).toContain('"Data, ""Base"" I"');
    expect(csv).toContain('"lab 1","1","Lab 12","Eng. Omar"');
    expect(csv.indexOf('"Saturday"')).toBeLessThan(csv.indexOf('"Sunday"'));
    expect(csv.indexOf('"Sunday"')).toBeLessThan(csv.indexOf('"Monday"'));
    expect(csv).toContain('"08:30","10:00"');
  });
  it.each(['=HYPERLINK("evil")', "+SUM(1)", "-1+2", "@SUM(1)", " =1", "\tformula"])(
    "neutralizes spreadsheet formulas in %s",
    (label) => {
      const result = fixture();
      result.student.fullName = label;
      expect(scheduleCsv(result)).toContain(`"'${label.replaceAll('"', '""')}"`);
    },
  );
  it("downloads a named CSV file and releases its browser URL", () => {
    vi.useFakeTimers();
    const append = vi.spyOn(document.body, "append");
    downloadSchedule(fixture());
    const link = append.mock.calls[0]![0] as HTMLAnchorElement;
    expect(link.download).toBe("chronos-schedule-64-12345-Winter-2026-r2.csv");
    expect(link.href).toBe("blob:schedule");
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
    expect(document.body.contains(link)).toBe(false);
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:schedule");
  });
});
describe("schedule export controls", () => {
  it("fetches a fresh processed schedule before downloading and links to the print preview", async () => {
    mount(<ScheduleExportActions />);
    expect(screen.getByRole("link", { name: "Print / Save PDF" }).getAttribute("href")).toBe(
      "/timetable/print",
    );
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await waitFor(() => expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce());
    expect(mocks.fetch).toHaveBeenCalledOnce();
  });
  it("reports changed eligibility without creating a download", async () => {
    mocks.fetch.mockRejectedValue(new Error("Schedule was reopened. Please wait for processing."));
    mount(<ScheduleExportActions />);
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert").textContent).toContain("reopened");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
describe("print schedule preview", () => {
  it("prints the freshly checked revision with identity, every assigned session and days off", async () => {
    const fresh = fixture();
    fresh.schedule.revision = 3;
    fresh.schedule.sessions[0]!.room = "H9";
    mocks.fetch.mockResolvedValue(fresh);
    mount(<PrintSchedulePage />);
    expect(screen.getByRole("heading", { name: "Nour أحمد" })).toBeTruthy();
    expect(screen.getByRole("table").querySelectorAll("tbody tr")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Back to timetable" }).getAttribute("href")).toBe(
      "/timetable",
    );
    fireEvent.click(screen.getByRole("button", { name: "Print / Save PDF" }));
    await waitFor(() => expect(window.print).toHaveBeenCalledOnce());
    expect(mocks.fetch).toHaveBeenCalledOnce();
    expect(screen.getByText(/Revision 3/)).toBeTruthy();
    expect(screen.getByText("H9")).toBeTruthy();
    expect(screen.getByText(/Days off: Tuesday, Wednesday, Thursday, Friday/)).toBeTruthy();
  });
  it("removes the cached printable schedule and never prints after eligibility is revoked", async () => {
    mocks.fetch.mockRejectedValue(new Error("Your schedule must be processed."));
    mount(<PrintSchedulePage />);
    fireEvent.click(screen.getByRole("button", { name: "Print / Save PDF" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("table")).toBeNull();
    expect(window.print).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Reload processed schedule" })).toBeTruthy();
  });
  it("shows no printable data when the endpoint rejects a direct visit", () => {
    mocks.query.mockReturnValue({
      isError: true,
      isPending: false,
      error: new Error("Only students may export."),
      refetch: vi.fn(),
    });
    mount(<PrintSchedulePage />);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("button", { name: "Print / Save PDF" })).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Only students");
  });
});
