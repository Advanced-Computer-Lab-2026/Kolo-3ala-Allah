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
export function historyCsv(entries: Awaited<ReturnType<typeof filteredHistory>>) {
  const cell = (value: string | number | null) => {
    let text = String(value ?? "");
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
    [
      "Student ID,Student name,Action,Schedule version,Staff name,Staff email,Staff role,Time (UTC),Reopening reason",
      ...rows,
    ].join("\r\n") + "\r\n"
  );
}
