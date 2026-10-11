import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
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

  async function extractPdf(buffer: Buffer) {
    const loadingTask = getDocument({ data: Uint8Array.from(buffer) });
    const document = await loadingTask.promise;
    const pages: string[] = [];
    const textBounds: { left: number; right: number; bottom: number; top: number }[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const textItems = content.items.filter((item) => "str" in item);
      pages.push(textItems.map((item) => item.str).join(" "));
      for (const item of textItems) {
        textBounds.push({
          left: item.transform[4],
          right: item.transform[4] + item.width,
          bottom: item.transform[5],
          top: item.transform[5] + item.height,
        });
      }
    }
    await loadingTask.destroy();
    return { pages, textBounds };
  }

  it("creates a parseable PDF containing the recorded transcript fields", async () => {
    const buffer = await generateTranscriptPdf(sampleTranscript);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 8).toString("ascii")).toBe("%PDF-1.4");
    expect(buffer.toString("latin1")).toContain("/FontFile2");

    const { pages } = await extractPdf(buffer);
    const text = pages.join(" ");
    expect(pages).toHaveLength(1);
    expect(text).toContain("Nouran Ahmed");
    expect(text).toContain("64-12345");
    expect(text).toContain("2026/2027");
    expect(text).toContain("CSEN 501");
    expect(text).toContain("Algorithms");
    expect(text).toContain("First makeup");
    expect(text).toContain("Second makeup");
    expect(text).toContain("No final course grade is calculated from makeup results.");
  });

  it("preserves Arabic and accented Latin text in extracted PDF text", async () => {
    const unicodeTranscript: Transcript = {
      ...sampleTranscript,
      student: { ...sampleTranscript.student, fullName: "مريم أحمد García" },
      courses: sampleTranscript.courses.map((course) => ({
        ...course,
        term: { ...course.term, name: "Été 2027 - الفصل الصيفي" },
        courseName: "Équations différentielles المتقدمة",
        result: "ممتاز",
      })),
    };
    const { pages } = await extractPdf(await generateTranscriptPdf(unicodeTranscript));
    const text = pages.join(" ");

    expect(text).toContain("García");
    expect(text).toContain("أحمد");
    expect(text).toContain("مريم");
    expect(text).toContain("Équations différentielles المتقدمة");
    expect(text).toContain("Été 2027");
    expect(text).toContain("الفصل");
    expect(text).toContain("الصيفي");
    expect(text).toContain("ممتاز");
    expect(text.includes("????")).toBe(false);
  });

  it("wraps long identity, term, course, and result text across readable pages", async () => {
    const longName = "Mariam Élodie أحمد ".repeat(18).trim();
    const longCourseName = "Advanced Multilingual Systems and Data Analysis المتقدمة "
      .repeat(8)
      .trim();
    const longTranscript: Transcript = {
      academicYear: "2026/2027 - العام الدراسي الجامعي الطويل للغاية والمتقدم",
      student: {
        ...sampleTranscript.student,
        fullName: longName,
        studentId: "STUDENT-".repeat(15),
      },
      courses: Array.from({ length: 24 }, (_, index) => ({
        id: `course-${index}`,
        term: {
          id: "term-winter",
          name: "Winter term - الفصل الشتوي للعام الدراسي الجامعي الطويل للغاية والمتقدم",
          season: "winter" as const,
        },
        courseCode: `CSEN-${String(index).padStart(3, "0")}`,
        courseName: `${longCourseName} ${index}`,
        creditHours: 4,
        result: `Recorded result ${"ممتاز ".repeat(6)}${index}`,
        makeups: [],
      })),
    };
    const { pages, textBounds } = await extractPdf(await generateTranscriptPdf(longTranscript));
    const text = pages.join(" ");

    expect(pages.length).toBeGreaterThan(1);
    expect(text).toContain("Mariam Élodie");
    expect(text.match(/Mariam/g)).toHaveLength(18);
    expect(text).toContain("Advanced Multilingual Systems and Data Analysis");
    expect(text).toContain("المتقدمة");
    expect(text).toContain("WINTER TERM RESULTS");
    expect(text).toContain("الشتوي");
    expect(text).toContain("CSEN-023");
    expect(text).toContain("Recorded result");
    expect(text).toContain(`Page 1 of ${pages.length}`);
    expect(text).toContain(`Page ${pages.length} of ${pages.length}`);
    expect(textBounds.length).toBeGreaterThan(0);
    for (const bounds of textBounds) {
      expect(bounds.left).toBeGreaterThanOrEqual(0);
      expect(bounds.right).toBeLessThanOrEqual(595.28);
      expect(bounds.bottom).toBeGreaterThanOrEqual(0);
      expect(bounds.top).toBeLessThanOrEqual(841.89);
    }
  });

  it("handles an empty courses list gracefully", async () => {
    const emptyTranscript: Transcript = {
      academicYear: "2027/2028",
      student: {
        id: "student-1",
        fullName: "Nouran Ahmed",
        studentId: null,
      },
      courses: [],
    };
    const { pages } = await extractPdf(await generateTranscriptPdf(emptyTranscript));

    expect(pages).toHaveLength(1);
    expect(pages[0]).toContain("No academic results have been recorded for 2027/2028.");
  });
});
