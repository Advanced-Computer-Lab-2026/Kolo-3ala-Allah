import type { paths } from "../../shared/api/schema";
type HistoryRows =
  paths["/api/schedules/history"]["get"]["responses"][200]["content"]["application/json"];
export function historyCsv(entries: HistoryRows) {
  const cell = (value: string | number | null) => {
    let text = String(value ?? "");
    // Prefix formula-like cells to prevent spreadsheet execution.
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const rows = entries.map((entry) =>
    [
      entry.studentId,
      entry.studentName,
      entry.action,
      entry.revision,
      entry.staffName,
      entry.staffEmail,
      entry.staffRole,
      entry.occurredAt,
      entry.reason,
    ]
      .map(cell)
      .join(","),
  );
  return (
    "\uFEFF" +
    [
      "Student ID,Student name,Action,Schedule version,Staff name,Staff email,Staff role,Time (UTC),Reopening reason",
      ...rows,
    ].join("\r\n") +
    "\r\n"
  );
}
