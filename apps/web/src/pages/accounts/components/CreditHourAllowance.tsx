import type { paths } from "../../../shared/api/schema";

type StudentDetails =
  paths["/api/accounts/students/{id}"]["get"]["responses"][200]["content"]["application/json"];

export function CreditHourAllowance({
  allowance,
}: {
  allowance: StudentDetails["creditHourAllowance"];
}) {
  return (
    <div className="p-4 rounded-2xl bg-white/70 border border-white/90 shadow-inner">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-[#62666f] uppercase tracking-wider">
          Calculated Allowance
        </span>
        <span className="px-2 py-0.5 rounded-full bg-black text-white text-[10px] font-bold">
          Academic policy
        </span>
      </div>
      {allowance ? (
        <>
          <div className="flex items-baseline gap-2 mb-1">
            <span id="drawerHoursAllowance" className="text-3xl font-extrabold text-ink">
              {allowance.allowedHours} hrs
            </span>
            <span className="text-xs text-[#62666f] font-medium">
              / {allowance.standardHours} base term
            </span>
          </div>
          <div className="text-[11px] text-[#62666f] font-mono bg-black/5 p-2 rounded-xl border border-white/60">
            {allowance.reductionPercent
              ? `${allowance.standardHours} base hours, ${allowance.reductionPercent}% probation reduction, rounded up`
              : "Standard semester allowance"}
          </div>
        </>
      ) : (
        <p className="text-xs text-[#62666f]">Allowance unavailable for this academic record.</p>
      )}
    </div>
  );
}
