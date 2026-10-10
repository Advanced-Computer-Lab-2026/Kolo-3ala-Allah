// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranscriptPage } from "./TranscriptPage";

const mocks = vi.hoisted(() => ({
  role: "advising-student",
  mutate: vi.fn(),
  isPending: false,
  isError: false,
  errorMessage: null as string | null,
}));

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: mocks.role } }),
}));
vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => ({
    data: [{ id: "student-1", fullName: "Other Student", studentId: "64-20002" }],
    isPending: false,
    isError: false,
  }),
}));
vi.mock("../../shared/api/transcripts", () => ({
  useAttendedYears: () => ({ data: ["2026/2027"], isPending: false, isError: false }),
  useTranscript: () => ({
    data: {
      academicYear: "2026/2027",
      student: { id: "student", fullName: "Student Name", studentId: "64-10001" },
      courses: [
        {
          id: "attempt",
          term: { id: "term", name: "Winter 2026", season: "winter" },
          courseCode: "CSEN 501",
          courseName: "Algorithms",
          creditHours: 4,
          result: "F",
          makeups: [
            { attempt: "first", examinationDate: "2027-09-01T09:00:00.000Z", result: "F" },
            { attempt: "second", examinationDate: "2027-10-01T09:00:00.000Z", result: "C" },
          ],
        },
        {
          id: "summer-attempt",
          term: { id: "summer-term", name: "Summer 2027", season: "summer" },
          courseCode: "MATH 501",
          courseName: "Mathematics V (Discrete Math)",
          creditHours: 4,
          result: "B",
          makeups: [],
        },
      ],
    },
    isPending: false,
    isError: false,
  }),
  useDownloadTranscriptPdf: () => ({
    mutate: mocks.mutate,
    isPending: mocks.isPending,
    isError: mocks.isError,
    error: mocks.errorMessage ? new Error(mocks.errorMessage) : null,
  }),
}));

describe("transcript page", () => {
  beforeEach(() => {
    mocks.role = "advising-student";
    mocks.mutate.mockClear();
    mocks.isPending = false;
    mocks.isError = false;
    mocks.errorMessage = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("shows the original and each makeup result under the original term", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/transcript"]}>
        <TranscriptPage />
      </MemoryRouter>,
    );
    expect(html).toContain("Winter 2026");
    expect(html).toContain("Original course-attempt result");
    expect(html).toContain("first makeup result");
    expect(html).toContain("second makeup result");
    expect(html).toContain("No final course grade is calculated");
    expect(html).toContain("Exam 1 Sept 2027");
    expect(html).toContain("1 Sept 2027");
    expect(html).toContain("1 Oct 2027");
    expect(html).toContain("2026/2027");
    expect(html).toContain('aria-label="summer results"');
    expect(html).toContain("Summer 2027");
    expect(html).toContain("MATH 501 · Mathematics V (Discrete Math)");
    expect(html).toContain("Download Official Transcript PDF");
  });

  it("allows advising students to download their own transcript as PDF", () => {
    mocks.role = "advising-student";
    render(
      <MemoryRouter initialEntries={["/transcript"]}>
        <TranscriptPage />
      </MemoryRouter>,
    );

    const button = screen.getByRole("button", { name: /Download Official Transcript PDF/i });
    expect(button).toBeDefined();
    fireEvent.click(button);

    expect(mocks.mutate).toHaveBeenCalledWith({
      studentId: null,
      own: true,
      academicYear: "2026/2027",
    });
  });

  it("allows advisors and coordinators to download advisee transcript as PDF", () => {
    mocks.role = "advisor";
    render(
      <MemoryRouter initialEntries={["/transcript?student=student-1"]}>
        <TranscriptPage />
      </MemoryRouter>,
    );

    const button = screen.getByRole("button", { name: /Download Official Transcript PDF/i });
    expect(button).toBeDefined();
    fireEvent.click(button);

    expect(mocks.mutate).toHaveBeenCalledWith({
      studentId: "student-1",
      own: false,
      academicYear: "2026/2027",
    });
  });

  it("displays download errors when the PDF request fails", () => {
    mocks.isError = true;
    mocks.errorMessage = "You do not have access to download this transcript.";

    render(
      <MemoryRouter initialEntries={["/transcript"]}>
        <TranscriptPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "You do not have access to download this transcript.",
    );
  });
});
