import type { ExtraHoursRequestHistory } from "./contract.js";

type GatewayOutcome = {
  status: "failed" | "cancelled";
  occurredAt?: Date | null;
};

type GatewayHistory = {
  gatewayPaymentStatus?: GatewayOutcome["status"] | null;
  gatewayPaymentHistory?: readonly GatewayOutcome[];
};

export function legacyGatewayOutcome(request: GatewayHistory): GatewayOutcome | null {
  if (request.gatewayPaymentStatus && !request.gatewayPaymentHistory?.length) {
    return { status: request.gatewayPaymentStatus, occurredAt: null };
  }
  return null;
}

export function extraHoursRequestHistory(
  request: GatewayHistory & {
    status: ExtraHoursRequestHistory["status"];
    approvedAt?: Date | null;
    decidedAt?: Date | null;
    responseNote?: string | null;
    withdrawnAt?: Date | null;
    activatedAt?: Date | null;
    cancelledAt?: Date | null;
    reversalType?: "refund" | "deferred-charge-cancellation" | null;
  },
): ExtraHoursRequestHistory {
  const legacyOutcome = legacyGatewayOutcome(request);
  const outcomes = legacyOutcome ? [legacyOutcome] : (request.gatewayPaymentHistory ?? []);
  const { status, reversalType } = request;
  const result =
    status === "pending" || status === "rejected" || status === "withdrawn" ? status : "approved";
  const events: ExtraHoursRequestHistory["events"] = [];

  if (result === "approved") {
    events.push({
      kind: "awaiting-payment-choice",
      occurredAt: (request.approvedAt ?? request.decidedAt)?.toISOString() ?? null,
    });
  }
  for (const outcome of outcomes) {
    events.push({
      kind: outcome.status === "failed" ? "gateway-payment-failed" : "gateway-payment-cancelled",
      occurredAt: outcome.occurredAt?.toISOString() ?? null,
    });
  }
  if (status === "withdrawn") {
    events.push({ kind: "withdrawn", occurredAt: request.withdrawnAt?.toISOString() ?? null });
  }
  if (status === "paid" || reversalType === "refund") {
    events.push({ kind: "paid", occurredAt: request.activatedAt?.toISOString() ?? null });
  }
  if (status === "deferred" || reversalType === "deferred-charge-cancellation") {
    events.push({ kind: "deferred", occurredAt: request.activatedAt?.toISOString() ?? null });
  }
  if (status === "cancelled") {
    events.push({
      kind: reversalType === "refund" ? "refunded" : "cancelled",
      occurredAt: request.cancelledAt?.toISOString() ?? null,
    });
  }

  return {
    status:
      status === "awaiting-payment-choice"
        ? (request.gatewayPaymentStatus ?? status)
        : status === "cancelled" && reversalType === "refund"
          ? "refunded"
          : status,
    decision: {
      result,
      decidedAt:
        (request.decidedAt ?? (result === "approved" ? request.approvedAt : null))?.toISOString() ??
        null,
      responseNote: request.responseNote ?? null,
    },
    events,
  };
}
