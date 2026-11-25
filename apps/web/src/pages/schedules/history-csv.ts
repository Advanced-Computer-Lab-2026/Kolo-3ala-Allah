import type { paths } from "../../shared/api/schema";
type HistoryRows =
  paths["/api/schedules/history"]["get"]["responses"][200]["content"]["application/json"];

/** Guard spreadsheet formula injection without embedding control chars in a regex literal. */
export function csvCellNeedsFormulaGuard(text: string): boolean {
  let index = 0;
  while (index < text.length) {
    const code = text.charCodeAt(index);
    // Skip ASCII C0 controls and space (U+0000–U+0020).
    if (code <= 0x20) {
      index += 1;
      continue;
    }
    // Preserve prior /\s/ behavior for other Unicode whitespace.
    if (/\s/u.test(text[index]!)) {
      index += 1;
      continue;
    }
    break;
  }
  const leading = text[index];
  return leading === "=" || leading === "+" || leading === "-" || leading === "@";
}

export function historyCsv(entries: HistoryRows) {
  const cell = (value: string | number | null) => {
    let text = String(value ?? "");
    // Prefix formula-like cells to prevent spreadsheet execution.
    if (csvCellNeedsFormulaGuard(text)) text = `'${text}`;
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
