import { describe, expect, it } from "vitest";
import type { Transcript } from "./contract.js";
import { generateTranscriptPdf } from "./pdf.js";

describe("generateTranscriptPdf", () => {
  const sampleTranscript: Transcript = {
    academicYear: "2026/2027",
    student: {
      id: "student-1",
      fullName: "Nouran Ahmed",
      studentId: "64-12345",
    },
    courses: [
      {
        id: "course-1",
        term: { id: "term-1", name: "Winter 2026", season: "winter" },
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
        id: "course-2",
        term: { id: "term-2", name: "Spring 2027", season: "spring" },
        courseCode: "CSEN 502",
        courseName: "Software Engineering",
        creditHours: 4,
        result: "B+",
        makeups: [],
      },
    ],
  };

  it("produces a valid PDF buffer starting with %PDF-1.4 and ending with %%EOF", () => {
    const buffer = generateTranscriptPdf(sampleTranscript);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);

    const pdfString = buffer.toString("utf-8");
    expect(pdfString.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfString.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(pdfString).toContain("/Type /Catalog");
    expect(pdfString).toContain("/Type /Pages");
    expect(pdfString).toContain("trailer");
    expect(pdfString).toContain("startxref");
  });

  it("contains student details, course codes, and makeup results in content streams", () => {
    const buffer = generateTranscriptPdf(sampleTranscript);
    const pdfString = buffer.toString("utf-8");

    expect(pdfString).toContain("Nouran Ahmed");
    expect(pdfString).toContain("64-12345");
    expect(pdfString).toContain("2026/2027");
    expect(pdfString).toContain("CSEN 501");
    expect(pdfString).toContain("Algorithms");
    expect(pdfString).toContain("First makeup:");
    expect(pdfString).toContain("Second makeup:");
    expect(pdfString).toContain("No final course grade is calculated from makeup results.");
  });

  it("handles empty courses list gracefully", () => {
    const emptyTranscript: Transcript = {
      academicYear: "2027/2028",
      student: {
        id: "student-1",
        fullName: "Nouran Ahmed",
        studentId: null,
      },
      courses: [],
    };
    const buffer = generateTranscriptPdf(emptyTranscript);
    const pdfString = buffer.toString("utf-8");

    expect(pdfString.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfString).toContain("No academic results have been recorded for 2027/2028.");
  });
});
