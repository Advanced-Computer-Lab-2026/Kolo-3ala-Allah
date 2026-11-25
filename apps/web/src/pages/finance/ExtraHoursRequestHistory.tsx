import type { paths } from "../../shared/api/schema";
import { formatInstant } from "../../shared/ui/labels";
import { pulseDot } from "../../shared/ui/styles";

export type ExtraHoursHistory =
  paths["/api/finance/extra-hours/history"]["get"]["responses"][200]["content"]["application/json"][number]["requestHistory"];

const statusLabels: Record<ExtraHoursHistory["status"], string> = {
  pending: "Pending",
  "awaiting-payment-choice": "Awaiting payment choice",
  paid: "Paid",
  deferred: "Deferred to next installment",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  rejected: "Rejected",
  withdrawn: "Withdrawn by Advisor",
};

const eventLabels: Record<ExtraHoursHistory["events"][number]["kind"], string> = {
  withdrawn: "Request withdrawn",
  "awaiting-payment-choice": "Awaiting payment choice",
  "gateway-payment-failed": "Gateway payment failed",
  "gateway-payment-cancelled": "Gateway payment cancelled",
  paid: "Payment confirmed",
  deferred: "Charge deferred to next installment",
  cancelled: "Request cancelled",
  refunded: "Refund issued",
};

const decisionLabels: Record<ExtraHoursHistory["decision"]["result"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "No decision recorded",
};

export function ExtraHoursStatus({ status }: { status: ExtraHoursHistory["status"] }) {
  const tone =
    status === "paid" || status === "refunded"
      ? "bg-emerald-500/15 text-emerald-900"
      : status === "deferred" || status === "awaiting-payment-choice"
        ? "bg-amber-500/15 text-amber-950"
        : status === "failed" || status === "cancelled" || status === "withdrawn"
          ? "bg-red-500/10 text-red-800"
          : "bg-wash text-secondary";
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ${tone}`}
    >
      {status === "pending" || status === "awaiting-payment-choice" ? (
        <span aria-hidden="true" className={pulseDot} />
      ) : null}
      {statusLabels[status]}
    </span>
  );
}

export function ExtraHoursRequestHistory({ history }: { history: ExtraHoursHistory }) {
  const { decision, events } = history;
  return (
    <div className="space-y-2 border-t border-line pt-3 text-sm">
      <p className="font-semibold text-ink">Decision and payment history</p>
      <ol className="space-y-2">
        <li>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-ink">
              Coordinator decision · {decisionLabels[decision.result]}
            </span>
            {decision.decidedAt ? (
              <time className="text-xs text-muted" dateTime={decision.decidedAt}>
                {formatInstant(decision.decidedAt)}
              </time>
            ) : null}
          </div>
          {decision.responseNote ? (
            <p className="mt-1 wrap-break-word text-muted">{decision.responseNote}</p>
          ) : null}
        </li>
        {events.map(({ kind, occurredAt }, index) => (
          <li
            key={`${kind}-${index}`}
            className="flex flex-wrap items-baseline justify-between gap-x-3"
          >
            <span className="text-ink">{eventLabels[kind]}</span>
            {occurredAt ? (
              <time className="text-xs text-muted" dateTime={occurredAt}>
                {formatInstant(occurredAt)}
              </time>
            ) : (
              <span className="text-xs text-muted">Date unavailable</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
