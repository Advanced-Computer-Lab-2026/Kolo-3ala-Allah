import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createStripeCheckoutSession, parseStripeCheckoutEvent } from "./stripe-checkout.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Stripe test-mode Checkout", () => {
  it("creates an EGP test Checkout Session with request-bound metadata and idempotency", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_example");
    vi.stubEnv("WEB_ORIGIN", "http://localhost:5173");
    const fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk_test_example");
      expect(new Headers(init?.headers).get("idempotency-key")).toBe("extra-hours-request-1");
      const form = new URLSearchParams(String(init?.body));
      expect(form.get("mode")).toBe("payment");
      expect(form.has("payment_method_types[0]")).toBe(false);
      expect(form.get("line_items[0][price_data][currency]")).toBe("egp");
      expect(form.get("line_items[0][price_data][unit_amount]")).toBe("60000");
      expect(form.get("metadata[requestId]")).toBe("request");
      expect(form.get("metadata[studentUserId]")).toBe("student");
      expect(form.get("success_url")).toContain("/wallet?checkout=success");
      expect(form.get("cancel_url")).toContain("/wallet?checkout=cancelled");
      return new Response(
        JSON.stringify({ id: "cs_test_session", url: "https://checkout.stripe.com/c/pay/test" }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetch);

    await expect(
      createStripeCheckoutSession({
        requestId: "request",
        studentUserId: "student",
        amount: 600,
        attempt: 1,
      }),
    ).resolves.toEqual({
      id: "cs_test_session",
      url: "https://checkout.stripe.com/c/pay/test",
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("refuses live Stripe keys and non-test Checkout Sessions", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_example");
    await expect(
      createStripeCheckoutSession({
        requestId: "request",
        studentUserId: "student",
        amount: 600,
        attempt: 1,
      }),
    ).rejects.toThrow("beginning with sk_test_");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_example");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ id: "cs_live_wrong", url: "https://stripe.test" })),
      ),
    );
    await expect(
      createStripeCheckoutSession({
        requestId: "request",
        studentUserId: "student",
        amount: 600,
        attempt: 1,
      }),
    ).rejects.toThrow("could not start test checkout");
  });

  it("authenticates signed events and rejects tampered or stale payloads", () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_example");
    const payload = Buffer.from(
      JSON.stringify({
        id: "evt_test_1",
        type: "checkout.session.expired",
        data: {
          object: {
            id: "cs_test_1",
            client_reference_id: "request",
            amount_total: 60000,
            currency: "egp",
            payment_status: "unpaid",
            payment_intent: null,
            metadata: { requestId: "request", studentUserId: "student" },
          },
        },
      }),
    );
    const timestamp = 1_800_000_000;
    const digest = createHmac("sha256", "whsec_example")
      .update(`${timestamp}.`)
      .update(payload)
      .digest("hex");
    const signature = `t=${timestamp},v1=${digest}`;

    expect(parseStripeCheckoutEvent(payload, signature, timestamp).type).toBe(
      "checkout.session.expired",
    );
    expect(() =>
      parseStripeCheckoutEvent(Buffer.from(`${payload} `), signature, timestamp),
    ).toThrow("signature is invalid");
    expect(() => parseStripeCheckoutEvent(payload, signature, timestamp + 301)).toThrow(
      "timestamp is invalid",
    );
  });
});
