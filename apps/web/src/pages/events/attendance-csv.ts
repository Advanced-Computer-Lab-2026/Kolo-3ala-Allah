import type { AttendeeInput, EventAttendee } from "../../shared/api/events";

/** RFC 4180 rows: quoted fields may contain commas, quotes ("") and line breaks. */
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  const source = text.replace(/^﻿/, "");
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === "," || char === ";" || char === "\t") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

const columns = {
  name: ["name", "full name", "fullname", "attendee", "student name"],
  email: ["email", "e-mail", "email address", "mail"],
  studentId: ["student id", "studentid", "id", "student number", "university id"],
  present: ["present", "attended", "attendance", "checked in"],
};

function column(headers: string[], names: string[]) {
  return headers.findIndex((header) => names.includes(header.trim().toLowerCase()));
}

export type AttendanceImport = {
  attendees: AttendeeInput[];
  /** Row numbers (1-based, counting the header) that could not be read. */
  invalidRows: number[];
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const truthy = ["yes", "y", "true", "1", "present", "x", "✓"];

/**
 * Reads a CSV with a header row naming at least a name column. Email, student ID
 * and present columns are optional. Without a recognisable header the first
 * three columns are read as name, email and student ID.
 */
export function readAttendanceCsv(text: string): AttendanceImport {
  const rows = parseCsv(text);
  if (rows.length === 0) return { attendees: [], invalidRows: [] };
  const headers = rows[0]!;
  let index = {
    name: column(headers, columns.name),
    email: column(headers, columns.email),
    studentId: column(headers, columns.studentId),
    present: column(headers, columns.present),
  };
  let body = rows.slice(1),
    offset = 2;
  if (index.name < 0) {
    index = { name: 0, email: 1, studentId: 2, present: -1 };
    body = rows;
    offset = 1;
  }
  const attendees: AttendeeInput[] = [];
  const invalidRows: number[] = [];
  body.forEach((cells, position) => {
    const read = (at: number) => (at >= 0 ? (cells[at] ?? "").trim() : "");
    const name = read(index.name).slice(0, 120);
    let email = read(index.email);
    let studentId = read(index.studentId);
    // Headerless files may put the ID before the email.
    if (email && !emailPattern.test(email) && emailPattern.test(studentId))
      [email, studentId] = [studentId, email];
    if (!name || (email && !emailPattern.test(email))) {
      invalidRows.push(position + offset);
      return;
    }
    attendees.push({
      name,
      email: email || null,
      studentId: studentId.slice(0, 40) || null,
      ...(index.present >= 0
        ? { present: truthy.includes(read(index.present).toLowerCase()) }
        : {}),
    });
  });
  return { attendees, invalidRows };
}

function cell(value: string) {
  // Neutralise spreadsheet formulas and quote anything that needs it.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function attendanceCsv(attendees: EventAttendee[]) {
  const lines = [["Name", "Email", "Student ID", "Present"].join(",")];
  for (const attendee of attendees)
    lines.push(
      [
        attendee.name,
        attendee.email ?? "",
        attendee.studentId ?? "",
        attendee.present ? "Yes" : "No",
      ]
        .map(cell)
        .join(","),
    );
  return `﻿${lines.join("\r\n")}\r\n`;
}

export function downloadAttendanceCsv(title: string, attendees: EventAttendee[]) {
  const blob = new Blob([attendanceCsv(attendees)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${
    title
      .replace(/[^\w-]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "event"
  }-attendance.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadAttendanceTemplate() {
  const blob = new Blob(["\uFEFFName,Email,Student ID,Present\r\n"], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "attendance-template.csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
