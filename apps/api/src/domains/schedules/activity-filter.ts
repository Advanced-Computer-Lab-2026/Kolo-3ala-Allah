import type { z } from "zod";
import type { historyQuerySchema } from "./activity-contract.js";
import { getScheduleHistory } from "./activity-service.js";

export function cairoDate(instant: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find((value) => value.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export async function filteredHistory(query: z.infer<typeof historyQuerySchema>) {
  const term = query.search?.toLocaleLowerCase();
  return (await getScheduleHistory(query.studentUserId)).filter((entry) => {
    const day = cairoDate(entry.occurredAt);
    return (
      (!query.action || entry.action === query.action) &&
      (!query.from || day >= query.from) &&
      (!query.to || day <= query.to) &&
      (!term ||
        [entry.studentId, entry.staffName, entry.staffEmail].some((value) =>
          value?.toLocaleLowerCase().includes(term),
        ))
    );
  });
}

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

export function historyCsv(entries: Awaited<ReturnType<typeof filteredHistory>>) {
  const cell = (value: string | number | null) => {
    let text = String(value ?? "");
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
    [
      "Student ID,Student name,Action,Schedule version,Staff name,Staff email,Staff role,Time (UTC),Reopening reason",
      ...rows,
    ].join("\r\n") + "\r\n"
  );
}
