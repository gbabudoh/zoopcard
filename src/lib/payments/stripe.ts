import crypto from "crypto";
import {
  type CheckoutLinkResult,
  type CreateCheckoutInput,
  type VerifiedWebhookEvent,
  safeTimingEqual,
} from "./types";

export async function createStripeCheckout(
  input: CreateCheckoutInput
): Promise<CheckoutLinkResult> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", input.successUrl);
  params.set("cancel_url", input.cancelUrl);
  params.set("customer_email", input.clientEmail);
  params.set("client_reference_id", input.orderId);
  params.set("metadata[orderId]", input.orderId);
  params.set("metadata[campaignId]", input.campaignId);
  params.set("metadata[kind]", input.kind);

  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
  params.set("line_items[0][price_data][unit_amount]", String(input.grossAmount));
  params.set("line_items[0][price_data][product_data][name]", input.title);

  if (input.kind === "ADRAIL" && input.creatorSplitAccountId) {
    params.set(
      "payment_intent_data[application_fee_amount]",
      String(input.platformFeeAmount)
    );
    params.set(
      "payment_intent_data[transfer_data][destination]",
      input.creatorSplitAccountId
    );
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data?.url || !data?.id) {
    throw new Error(data?.error?.message || "Failed to create Stripe checkout session");
  }

  return {
    providerSessionId: data.id,
    paymentLinkUrl: data.url,
  };
}

export function verifyStripeWebhook(
  rawBody: string,
  headers: Headers
): VerifiedWebhookEvent {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const sigHeader = headers.get("stripe-signature");
  if (!webhookSecret || !sigHeader) {
    throw new Error("Missing Stripe webhook secret or signature");
  }

  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) {
    throw new Error("Malformed Stripe signature header");
  }

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  if (!safeTimingEqual(expected, v1)) {
    throw new Error("Invalid Stripe webhook signature");
  }

  const event = JSON.parse(rawBody);
  const obj = event?.data?.object ?? {};
  const paid =
    event?.type === "checkout.session.completed" &&
    obj?.payment_status === "paid";

  return {
    provider: "STRIPE",
    eventType: String(event?.type || "unknown"),
    orderId: obj?.metadata?.orderId || obj?.client_reference_id,
    providerSessionId: obj?.id,
    providerPaymentId: obj?.payment_intent,
    paid,
  };
}
