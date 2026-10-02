// Workbook requirement 59. Semesters 1–2 have no specified standard allowance.
export function calculateCreditHourAllowance(
  semester: number | null | undefined,
  standing: "good-academic-standing" | "probation" | null | undefined,
) {
  if (!semester || !Number.isInteger(semester) || semester < 3 || !standing) return null;
  const standardHours = semester <= 4 ? 34 : semester <= 6 ? 30 : semester === 7 ? 28 : 24;
  const reductionPercent: 0 | 25 = standing === "probation" ? 25 : 0;
  return {
    standardHours,
    allowedHours: Math.ceil((standardHours * (100 - reductionPercent)) / 100),
    reductionPercent,
  };
}
