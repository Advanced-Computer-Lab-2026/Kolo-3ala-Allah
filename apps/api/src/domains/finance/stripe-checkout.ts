import { createHmac, timingSafeEqual } from "node:crypto";

export type StripeCheckoutRequest = {
  requestId: string;
  studentUserId: string;
  amount: number;
  attempt: number;
};

export type StripeCheckoutSession = { id: string; url: string };

function stripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_")) {
    throw new Error("Stripe test mode requires an STRIPE_SECRET_KEY beginning with sk_test_.");
  }
  return key;
}

export async function createStripeCheckoutSession(
  input: StripeCheckoutRequest,
): Promise<StripeCheckoutSession> {
  const origin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
  const successUrl = new URL("/wallet?checkout=success", origin).toString();
  const cancelUrl = new URL(
    `/wallet?checkout=cancelled&requestId=${encodeURIComponent(input.requestId)}`,
    origin,
  ).toString();
  const body = new URLSearchParams({
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: input.requestId,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "egp",
    "line_items[0][price_data][unit_amount]": String(Math.round(input.amount * 100)),
    "line_items[0][price_data][product_data][name]": "Approved extra-hours amount",
    "metadata[requestId]": input.requestId,
    "metadata[studentUserId]": input.studentUserId,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeSecretKey()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `extra-hours-${input.requestId}-${input.attempt}`,
    },
    body,
  });
  const result: unknown = await response.json();
  if (
    !response.ok ||
    typeof result !== "object" ||
    result === null ||
    !("id" in result) ||
    typeof result.id !== "string" ||
    !result.id.startsWith("cs_test_") ||
    !("url" in result) ||
    typeof result.url !== "string"
  ) {
    throw new Error("Stripe could not start test checkout. Check the test-mode API configuration.");
  }
  return { id: result.id, url: result.url };
}

export async function retrieveStripeCheckoutSession(sessionId: string) {
  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: `Bearer ${stripeSecretKey()}` },
      signal: AbortSignal.timeout(8000),
    },
  );
  const result = (await response.json()) as StripeCheckoutDetails;
  if (
    !response.ok ||
    result?.id !== sessionId ||
    !sessionId.startsWith("cs_test_") ||
    !["open", "complete", "expired"].includes(result.status)
  )
    throw new Error("Stripe could not retrieve the test Checkout Session.");
  return result;
}

export async function expireStripeCheckoutSession(sessionId: string) {
  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}/expire`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeSecretKey()}` },
      signal: AbortSignal.timeout(8000),
    },
  );
  // Checkout may finish or expire between our lookup and the expiry request.
  const result = response.ok
    ? ((await response.json()) as StripeCheckoutDetails)
    : await retrieveStripeCheckoutSession(sessionId);
  if (result?.id !== sessionId || !["expired", "complete"].includes(result.status))
    throw new Error("Stripe could not cancel the active test Checkout Session.");
  return result;
}

type StripeCheckoutFields = {
  id: string;
  client_reference_id: string | null;
  amount_total: number | null;
  currency: string | null;
  payment_status: string;
  payment_intent: string | { id: string } | null;
  metadata: { requestId?: string; studentUserId?: string } | null;
};

export type StripeCheckoutDetails = StripeCheckoutFields & {
  status: "open" | "complete" | "expired";
  url: string | null;
};

export type StripeCheckoutEvent = {
  id: string;
  type:
    | "checkout.session.completed"
    | "checkout.session.async_payment_succeeded"
    | "checkout.session.async_payment_failed"
    | "checkout.session.expired";
  session: StripeCheckoutFields;
};

export function parseStripeCheckoutEvent(
  payload: Buffer,
  signature: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): StripeCheckoutEvent {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret?.startsWith("whsec_")) throw new Error("Stripe webhook is not configured.");
  if (!signature) throw new Error("Stripe signature is missing.");
  const parts = signature.split(",").map((part) => part.split("=", 2));
  const timestamp = Number(parts.find(([key]) => key === "t")?.[1]);
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value ?? "");
  if (!Number.isFinite(timestamp) || Math.abs(nowSeconds - timestamp) > 300)
    throw new Error("Stripe signature timestamp is invalid.");
  const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(payload).digest();
  const valid = signatures.some((value) => {
    if (!/^[a-f\d]{64}$/i.test(value)) return false;
    return timingSafeEqual(expected, Buffer.from(value, "hex"));
  });
  if (!valid) throw new Error("Stripe signature is invalid.");

  const parsed: unknown = JSON.parse(payload.toString("utf8"));
  if (typeof parsed !== "object" || parsed === null || !("data" in parsed))
    throw new Error("Stripe event payload is invalid.");
  const event = parsed as {
    id?: unknown;
    type?: unknown;
    data?: { object?: unknown };
  };
  if (
    typeof event.id !== "string" ||
    ![
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "checkout.session.expired",
    ].includes(String(event.type))
  )
    throw new Error("Stripe event type is not supported.");
  const value = event.data?.object;
  if (typeof value !== "object" || value === null || !("id" in value))
    throw new Error("Stripe Checkout Session is missing.");
  const session = value as StripeCheckoutEvent["session"];
  if (typeof session.id !== "string" || !session.id.startsWith("cs_test_"))
    throw new Error("Only Stripe test-mode Checkout Sessions are accepted.");
  return { id: event.id, type: event.type as StripeCheckoutEvent["type"], session };
}
