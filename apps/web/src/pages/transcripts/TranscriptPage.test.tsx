import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { TranscriptPage } from "./TranscriptPage";

vi.mock("../accounts/session", () => ({
  useAccount: () => ({ data: { role: "advising-student" } }),
}));
vi.mock("../../shared/api/schedules", () => ({
  useScheduleStudents: () => ({ data: [], isPending: false, isError: false }),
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
}));

describe("transcript page", () => {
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
  });
});
