import type { paths } from "../../../shared/api/schema";
import { CountUp } from "../../../shared/ui/CountUp";
import { Icon } from "../../../shared/ui/Icon";
import { badge } from "../../../shared/ui/styles";

type StudentDetails =
  paths["/api/accounts/students/{id}"]["get"]["responses"][200]["content"]["application/json"];

/** Allowance figures for a student; the caller supplies the section heading. */
export function CreditHourAllowance({
  allowance,
}: {
  allowance: StudentDetails["creditHourAllowance"];
}) {
  if (!allowance) {
    return <p className="text-sm text-muted">Allowance unavailable for this academic record.</p>;
  }
  const reduced = allowance.reductionPercent > 0;
  const share =
    allowance.standardHours > 0
      ? Math.min(100, Math.round((allowance.allowedHours / allowance.standardHours) * 100))
      : 0;
  return (
    <div className="rounded-xl border border-line bg-surface/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted">Allowed this term</div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span
              id="drawerHoursAllowance"
              className="text-3xl leading-none font-semibold tracking-tight text-ink tabular-nums"
            >
              <CountUp value={allowance.allowedHours} /> hrs
            </span>
            <span className="text-sm font-medium text-muted tabular-nums">
              of {allowance.standardHours} base
            </span>
          </div>
        </div>
        <span className={reduced ? badge.warning : badge.success}>
          <Icon name={reduced ? "bell" : "check"} className="size-3.5" />
          {reduced ? `${allowance.reductionPercent}% reduced` : "Full allowance"}
        </span>
      </div>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-line/70">
        <div
          className={`h-full origin-left rounded-full motion-safe:animate-draw-x ${reduced ? "bg-amber-600" : "bg-accent"}`}
          style={{ width: `${share}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-muted">
        {reduced
          ? `${allowance.standardHours} base hours, ${allowance.reductionPercent}% probation reduction, rounded up`
          : "Standard semester allowance"}
      </p>
    </div>
  );
}
