import { expect, it } from "vitest";
import { historyCsv } from "./history-csv";
it("exports the displayed rows with escaped quotes and safe spreadsheet cells", () => {
  const csv = historyCsv([
    {
      studentUserId: "1",
      studentId: "64-1234",
      studentName: "Student",
      action: "reopened",
      revision: 2,
      staffName: '=HYPERLINK("x")',
      staffEmail: "sara@guc.edu.eg",
      staffRole: "advisor",
      occurredAt: "2026-10-28T00:00:00Z",
      reason: "+unsafe",
    },
  ]);
  expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  expect(csv).toContain(`"'+unsafe"`);
});
