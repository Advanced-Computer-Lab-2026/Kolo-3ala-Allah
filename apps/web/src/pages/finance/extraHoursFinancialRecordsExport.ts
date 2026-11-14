import type { paths } from "../../shared/api/schema";

export type ExtraHoursFinancialRecordExportRow =
  paths["/api/finance/extra-hours/financial-records"]["get"]["responses"][200]["content"]["application/json"][number];

export const EXTRA_HOURS_FINANCIAL_RECORD_CSV_HEADERS = [
  "Student ID",
  "Student Name",
  "Request ID",
  "Request Status",
  "Settlement Option",
  "Payment Method",
  "Settlement Status",
  "Recorded At (UTC)",
  "Total Cost (EGP)",
  "Transaction Reference",
  "Deferred-Charge Reference",
] as const;

function csvCell(value: string | number | null) {
  const text = String(value ?? "");
  // Quote delimiters and neutralize spreadsheet formulas in textual cells.
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function financialRecordsCsvFilename(now = new Date()) {
  return `extra-hours-financial-records-${now.toISOString().slice(0, 10)}.csv`;
}

export function financialRecordsCsv(records: ExtraHoursFinancialRecordExportRow[]) {
  const rows: Array<Array<string | number | null>> = [
    [...EXTRA_HOURS_FINANCIAL_RECORD_CSV_HEADERS],
    ...records.map((record) => [
      record.student.studentId,
      record.student.fullName,
      record.requestId,
      record.status,
      record.settlementOption,
      record.paymentMethod,
      record.settlementStatus,
      record.recordedAt,
      record.amount,
      record.transactionReference,
      record.deferredChargeReference,
    ]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function downloadFinancialRecordsCsv(
  records: ExtraHoursFinancialRecordExportRow[],
  now = new Date(),
) {
  if (records.length === 0) return;
  const blob = new Blob([financialRecordsCsv(records)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = financialRecordsCsvFilename(now);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
