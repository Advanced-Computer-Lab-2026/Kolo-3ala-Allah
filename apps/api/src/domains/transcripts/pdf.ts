import type { Transcript } from "./contract.js";

function escapePdfText(text: string): string {
  // Replace smart quotes/dashes with ASCII and escape backslashes and parentheses
  const sanitized = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E]/g, "?");
  return sanitized.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

interface TextOp {
  kind: "text";
  font: "F1" | "F2" | "F3";
  size: number;
  x: number;
  y: number;
  text: string;
  color?: [number, number, number] | undefined;
}

interface RectOp {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: [number, number, number] | undefined;
  stroke?: [number, number, number] | undefined;
  lineWidth?: number | undefined;
}

interface LineOp {
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: [number, number, number];
  lineWidth?: number | undefined;
}

type DrawOp = TextOp | RectOp | LineOp;

class PageBuilder {
  public ops: DrawOp[] = [];

  drawText(
    text: string,
    x: number,
    y: number,
    size = 10,
    font: "F1" | "F2" | "F3" = "F1",
    color?: [number, number, number],
  ) {
    this.ops.push({ kind: "text", font, size, x, y, text, color });
  }

  drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill?: [number, number, number],
    stroke?: [number, number, number],
    lineWidth?: number,
  ) {
    this.ops.push({ kind: "rect", x, y, w, h, fill, stroke, lineWidth });
  }

  drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: [number, number, number] = [0.8, 0.8, 0.8],
    lineWidth = 1,
  ) {
    this.ops.push({ kind: "line", x1, y1, x2, y2, color, lineWidth });
  }

  toStream(): Buffer {
    const lines: string[] = [];
    for (const op of this.ops) {
      if (op.kind === "text") {
        lines.push("BT");
        if (op.color) {
          lines.push(`${op.color[0]} ${op.color[1]} ${op.color[2]} rg`);
        } else {
          lines.push("0 0 0 rg");
        }
        lines.push(`/${op.font} ${op.size} Tf`);
        lines.push(`${op.x.toFixed(2)} ${op.y.toFixed(2)} Td`);
        lines.push(`(${escapePdfText(op.text)}) Tj`);
        lines.push("ET");
      } else if (op.kind === "rect") {
        if (op.fill && op.stroke) {
          lines.push(`${op.lineWidth ?? 1} w`);
          lines.push(`${op.stroke[0]} ${op.stroke[1]} ${op.stroke[2]} RG`);
          lines.push(`${op.fill[0]} ${op.fill[1]} ${op.fill[2]} rg`);
          lines.push(
            `${op.x.toFixed(2)} ${op.y.toFixed(2)} ${op.w.toFixed(2)} ${op.h.toFixed(2)} re B`,
          );
        } else if (op.fill) {
          lines.push(`${op.fill[0]} ${op.fill[1]} ${op.fill[2]} rg`);
          lines.push(
            `${op.x.toFixed(2)} ${op.y.toFixed(2)} ${op.w.toFixed(2)} ${op.h.toFixed(2)} re f`,
          );
        } else if (op.stroke) {
          lines.push(`${op.lineWidth ?? 1} w`);
          lines.push(`${op.stroke[0]} ${op.stroke[1]} ${op.stroke[2]} RG`);
          lines.push(
            `${op.x.toFixed(2)} ${op.y.toFixed(2)} ${op.w.toFixed(2)} ${op.h.toFixed(2)} re S`,
          );
        }
      } else if (op.kind === "line") {
        lines.push(`${op.lineWidth ?? 1} w`);
        lines.push(`${op.color[0]} ${op.color[1]} ${op.color[2]} RG`);
        lines.push(
          `${op.x1.toFixed(2)} ${op.y1.toFixed(2)} m ${op.x2.toFixed(2)} ${op.y2.toFixed(2)} l S`,
        );
      }
    }
    return Buffer.from(lines.join("\n"), "utf-8");
  }
}

export function generateTranscriptPdf(transcript: Transcript): Buffer {
  const pages: PageBuilder[] = [];
  let currentPage = new PageBuilder();
  pages.push(currentPage);

  const leftMargin = 50;
  const rightMargin = 545;
  const contentWidth = rightMargin - leftMargin;
  const bottomMargin = 75;

  let y = 780;

  function checkPageBreak(requiredHeight: number) {
    if (y - requiredHeight < bottomMargin) {
      currentPage = new PageBuilder();
      pages.push(currentPage);
      y = 780;
      drawRunningHeader(currentPage);
    }
  }

  function drawRunningHeader(page: PageBuilder) {
    page.drawLine(leftMargin, 810, rightMargin, 810, [0.1, 0.1, 0.1], 1.5);
    page.drawText(
      "CHRONOS UNIVERSITY SYSTEM · ACADEMIC TRANSCRIPT",
      leftMargin,
      815,
      8,
      "F2",
      [0.3, 0.3, 0.3],
    );
    page.drawText(
      `${transcript.student.fullName} (${transcript.student.studentId ?? "ID not recorded"}) · ${transcript.academicYear}`,
      rightMargin - 250,
      815,
      8,
      "F1",
      [0.4, 0.4, 0.4],
    );
  }

  // Cover / Header on Page 1
  currentPage.drawRect(leftMargin, y - 2, contentWidth, 3, [0.05, 0.05, 0.05]);
  y -= 25;
  currentPage.drawText("GERMAN UNIVERSITY IN CAIRO", leftMargin, y, 16, "F2", [0.05, 0.05, 0.05]);
  y -= 18;
  currentPage.drawText("Official Academic Transcript", leftMargin, y, 13, "F2", [0.2, 0.2, 0.2]);
  currentPage.drawText(
    "Chronos Advising & Records",
    rightMargin - 150,
    y,
    9,
    "F1",
    [0.4, 0.4, 0.4],
  );
  y -= 15;
  currentPage.drawLine(leftMargin, y, rightMargin, y, [0.85, 0.85, 0.85], 1);
  y -= 20;

  // Student Info Card
  const infoCardHeight = 54;
  currentPage.drawRect(
    leftMargin,
    y - infoCardHeight + 12,
    contentWidth,
    infoCardHeight,
    [0.96, 0.97, 0.98],
    [0.88, 0.9, 0.92],
    1,
  );

  currentPage.drawText("STUDENT NAME", leftMargin + 14, y - 4, 7.5, "F2", [0.4, 0.4, 0.4]);
  currentPage.drawText(
    transcript.student.fullName,
    leftMargin + 14,
    y - 18,
    11,
    "F2",
    [0.1, 0.1, 0.1],
  );

  currentPage.drawText("STUDENT GUC ID", leftMargin + 200, y - 4, 7.5, "F2", [0.4, 0.4, 0.4]);
  currentPage.drawText(
    transcript.student.studentId ?? "Not recorded",
    leftMargin + 200,
    y - 18,
    10,
    "F1",
    [0.1, 0.1, 0.1],
  );

  currentPage.drawText("ACADEMIC YEAR", leftMargin + 350, y - 4, 7.5, "F2", [0.4, 0.4, 0.4]);
  currentPage.drawText(
    transcript.academicYear,
    leftMargin + 350,
    y - 18,
    10,
    "F2",
    [0.1, 0.1, 0.1],
  );

  y -= infoCardHeight + 15;

  const seasons = ["winter", "spring", "summer"] as const;
  const hasAnyCourses = transcript.courses.length > 0;

  if (!hasAnyCourses) {
    currentPage.drawRect(
      leftMargin,
      y - 40,
      contentWidth,
      40,
      [0.98, 0.98, 0.98],
      [0.85, 0.85, 0.85],
      1,
    );
    currentPage.drawText(
      `No academic results have been recorded for ${transcript.academicYear}.`,
      leftMargin + 16,
      y - 24,
      10,
      "F1",
      [0.4, 0.4, 0.4],
    );
    y -= 55;
  } else {
    for (const season of seasons) {
      const seasonCourses = transcript.courses.filter((course) => course.term.season === season);
      if (seasonCourses.length === 0) continue;

      checkPageBreak(70);

      // Season Header Banner
      const seasonTitle = `${season.toUpperCase()} TERM RESULTS`;
      currentPage.drawRect(leftMargin, y - 22, contentWidth, 24, [0.12, 0.15, 0.18]);
      currentPage.drawText(seasonTitle, leftMargin + 12, y - 15, 10.5, "F2", [1, 1, 1]);
      const termName = seasonCourses[0]?.term.name ?? "";
      if (termName) {
        currentPage.drawText(termName, rightMargin - 120, y - 15, 9, "F1", [0.9, 0.9, 0.9]);
      }
      y -= 30;

      // Table Header
      currentPage.drawRect(leftMargin, y - 16, contentWidth, 18, [0.92, 0.93, 0.95]);
      currentPage.drawText("COURSE", leftMargin + 10, y - 12, 8, "F2", [0.2, 0.2, 0.2]);
      currentPage.drawText("CREDIT HOURS", leftMargin + 260, y - 12, 8, "F2", [0.2, 0.2, 0.2]);
      currentPage.drawText("ORIGINAL RESULT", leftMargin + 360, y - 12, 8, "F2", [0.2, 0.2, 0.2]);
      y -= 22;

      // Course Rows
      for (const course of seasonCourses) {
        const makeupCount = course.makeups.length;
        const rowHeight = 24 + makeupCount * 16;
        checkPageBreak(rowHeight + 10);

        currentPage.drawLine(leftMargin, y + 4, rightMargin, y + 4, [0.88, 0.88, 0.88], 0.75);

        // Course code & name
        currentPage.drawText(course.courseCode, leftMargin + 10, y - 7, 9, "F2", [0.1, 0.1, 0.1]);
        const courseName = course.courseName ? ` · ${course.courseName}` : "";
        currentPage.drawText(courseName, leftMargin + 70, y - 7, 8.5, "F1", [0.3, 0.3, 0.3]);

        // Credit hours
        currentPage.drawText(
          course.creditHours != null ? `${course.creditHours} hrs` : "—",
          leftMargin + 260,
          y - 7,
          8.5,
          "F1",
          [0.2, 0.2, 0.2],
        );

        // Result
        currentPage.drawText(
          course.result ?? "Not recorded",
          leftMargin + 360,
          y - 7,
          9,
          "F2",
          [0.1, 0.1, 0.1],
        );

        let subY = y - 7;
        // Makeups
        for (const makeup of course.makeups) {
          subY -= 15;
          const examDate = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Africa/Cairo",
            dateStyle: "medium",
          }).format(new Date(makeup.examinationDate));
          const attemptLabel = `${makeup.attempt.charAt(0).toUpperCase() + makeup.attempt.slice(1)} makeup:`;
          currentPage.drawText(
            `↳  ${attemptLabel}`,
            leftMargin + 24,
            subY,
            8,
            "F3",
            [0.35, 0.35, 0.35],
          );
          currentPage.drawText(
            `Exam ${examDate}`,
            leftMargin + 120,
            subY,
            8,
            "F1",
            [0.45, 0.45, 0.45],
          );
          currentPage.drawText(
            `Result: ${makeup.result}`,
            leftMargin + 360,
            subY,
            8.5,
            "F2",
            [0.1, 0.1, 0.1],
          );
        }

        y -= rowHeight;
      }

      y -= 15;
    }
  }

  // Draw Footers on every page
  const totalPages = pages.length;
  for (let i = 0; i < totalPages; i++) {
    const page = pages[i]!;
    page.drawLine(leftMargin, 55, rightMargin, 55, [0.85, 0.85, 0.85], 0.8);
    page.drawText(
      "Results are shown as recorded. No final course grade is calculated from makeup results.",
      leftMargin,
      42,
      7.5,
      "F3",
      [0.45, 0.45, 0.45],
    );
    page.drawText(
      `Official transcript issued by Chronos Academic System · Page ${i + 1} of ${totalPages}`,
      rightMargin - 260,
      42,
      7.5,
      "F1",
      [0.45, 0.45, 0.45],
    );
  }

  // Assemble PDF document
  const chunks: Buffer[] = [];
  const offsets: number[] = [];
  let currentOffset = 0;

  function addChunk(data: Buffer | string): Buffer {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, "utf-8");
    chunks.push(buf);
    currentOffset += buf.length;
    return buf;
  }

  addChunk("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");

  function startObj(id: number) {
    offsets[id] = currentOffset;
    addChunk(`${id} 0 obj\n`);
  }

  function endObj() {
    addChunk("endobj\n");
  }

  // Object mapping:
  // 1: Catalog
  // 2: Pages tree
  // 3: Font F1 (Helvetica)
  // 4: Font F2 (Helvetica-Bold)
  // 5: Font F3 (Helvetica-Oblique)
  // For each page i (0 to totalPages - 1):
  //   pageObjId = 6 + i * 2
  //   contentObjId = 7 + i * 2

  const fontF1Id = 3;
  const fontF2Id = 4;
  const fontF3Id = 5;

  const pageObjIds: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    pageObjIds.push(6 + i * 2);
  }

  // 1: Catalog
  startObj(1);
  addChunk("<< /Type /Catalog /Pages 2 0 R >>\n");
  endObj();

  // 2: Pages tree
  startObj(2);
  const kidsStr = pageObjIds.map((id) => `${id} 0 R`).join(" ");
  addChunk(`<< /Type /Pages /Kids [${kidsStr}] /Count ${totalPages} >>\n`);
  endObj();

  // 3: Font F1
  startObj(fontF1Id);
  addChunk("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\n");
  endObj();

  // 4: Font F2
  startObj(fontF2Id);
  addChunk(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\n",
  );
  endObj();

  // 5: Font F3
  startObj(fontF3Id);
  addChunk(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>\n",
  );
  endObj();

  // Pages & Content Streams
  for (let i = 0; i < totalPages; i++) {
    const pageObjId = pageObjIds[i]!;
    const contentObjId = pageObjId + 1;
    const streamBuf = pages[i]!.toStream();

    // Page Object
    startObj(pageObjId);
    addChunk(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 ${fontF1Id} 0 R /F2 ${fontF2Id} 0 R /F3 ${fontF3Id} 0 R >> >> /Contents ${contentObjId} 0 R >>\n`,
    );
    endObj();

    // Content Stream
    startObj(contentObjId);
    addChunk(`<< /Length ${streamBuf.length} >>\nstream\n`);
    addChunk(streamBuf);
    addChunk("\nendstream\n");
    endObj();
  }

  const totalObjects = 6 + totalPages * 2;
  const xrefOffset = currentOffset;

  addChunk(`xref\n0 ${totalObjects}\n`);
  addChunk("0000000000 65535 f \n");
  for (let i = 1; i < totalObjects; i++) {
    const offStr = String(offsets[i] ?? 0).padStart(10, "0");
    addChunk(`${offStr} 00000 n \n`);
  }

  addChunk(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return Buffer.concat(chunks);
}
