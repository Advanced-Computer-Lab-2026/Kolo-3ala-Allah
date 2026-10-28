import type { paths } from "../../../shared/api/schema";

type StudentDetails =
  paths["/api/accounts/students/{id}"]["get"]["responses"][200]["content"]["application/json"];

export function CreditHourAllowance({
  allowance,
}: {
  allowance: StudentDetails["creditHourAllowance"];
}) {
  return (
    <div className="border-t border-line pt-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-muted">Calculated Allowance</span>
        <span className="rounded bg-wash px-2 py-1 text-xs font-semibold text-secondary">
          Academic policy
        </span>
      </div>
      {allowance ? (
        <>
          <div className="flex items-baseline gap-2 mb-1">
            <span id="drawerHoursAllowance" className="text-2xl font-semibold text-ink">
              {allowance.allowedHours} hrs
            </span>
            <span className="text-sm text-muted font-medium">
              / {allowance.standardHours} base term
            </span>
          </div>
          <div className="mt-1 text-sm leading-relaxed text-muted">
            {allowance.reductionPercent
              ? `${allowance.standardHours} base hours, ${allowance.reductionPercent}% probation reduction, rounded up`
              : "Standard semester allowance"}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">Allowance unavailable for this academic record.</p>
      )}
    </div>
  );
}
