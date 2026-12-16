import crypto from "crypto";
import {
  type CheckoutLinkResult,
  type CreateCheckoutInput,
  type VerifiedWebhookEvent,
  safeTimingEqual,
} from "./types";

function getBachsBaseUrl(apiKey: string): string {
  if (process.env.BACHS_API_BASE_URL) {
    return process.env.BACHS_API_BASE_URL.replace(/\/+$/, "");
  }
  return apiKey.startsWith("sk_sandbox_")
    ? "https://sandbox-api.bachs.io"
    : "https://api.bachs.io";
}

export async function createBachsCheckout(
  input: CreateCheckoutInput
): Promise<CheckoutLinkResult> {
  const apiKey = process.env.BACHS_API_KEY;
  if (!apiKey) {
    throw new Error("BACHS_API_KEY is not configured");
  }

  const baseUrl = getBachsBaseUrl(apiKey);
  const payload: Record<string, unknown> = {
    customer: {
      email: input.clientEmail,
      name: input.clientName,
    },
    amount: input.grossAmount,
    currency: input.currency.toLowerCase(),
    description: input.title,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata: {
      orderId: input.orderId,
      campaignId: input.campaignId,
      kind: input.kind,
    },
  };

  const res = await fetch(`${baseUrl}/v1/checkout-sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  const sessionUrl = data?.checkout_url || data?.url;
  if (!res.ok || !sessionUrl || !data?.id) {
    throw new Error(data?.message || data?.error || "Failed to create Bachs checkout session");
  }

  return {
    providerSessionId: String(data.id),
    paymentLinkUrl: String(sessionUrl),
  };
}

export function verifyBachsWebhook(
  rawBody: string,
  headers: Headers
): VerifiedWebhookEvent {
  const webhookSecret = process.env.BACHS_WEBHOOK_SECRET;
  const sigHeader = headers.get("x-bachs-signature");
  if (!webhookSecret || !sigHeader) {
    throw new Error("Missing Bachs webhook secret or X-Bachs-Signature header");
  }

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const normalizedSig = sigHeader.replace(/^sha256=/i, "").trim();
  if (!safeTimingEqual(expected, normalizedSig)) {
    throw new Error("Invalid Bachs webhook signature");
  }

  const event = JSON.parse(rawBody);
  const obj = event?.data?.object ?? event?.data ?? {};
  const eventType = String(event?.type || "unknown");
  const paid =
    (eventType === "checkout.completed" || eventType === "collection.succeeded") &&
    (obj?.status === "succeeded" || obj?.status === "paid" || !obj?.status);

  return {
    provider: "BACHS",
    eventType,
    orderId: obj?.metadata?.orderId,
    providerSessionId: obj?.id || obj?.session_id,
    providerPaymentId: obj?.payment_id || obj?.collection_id,
    paid,
  };
}

export async function createBachsTransfer(params: {
  destination: string;
  amountMinor: number;
  currency: string;
  transferGroup?: string;
  idempotencyKey: string;
}): Promise<{ transferId: string }> {
  const apiKey = process.env.BACHS_API_KEY;
  if (!apiKey) {
    throw new Error("BACHS_API_KEY is not configured");
  }

  const baseUrl = getBachsBaseUrl(apiKey);
  const res = await fetch(`${baseUrl}/v1/transfers`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify({
      destination: params.destination,
      amount: (params.amountMinor / 100).toFixed(2),
      currency: params.currency.toUpperCase(),
      ...(params.transferGroup ? { transfer_group: params.transferGroup } : {}),
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.id) {
    throw new Error(data?.message || data?.error || "Failed to create Bachs transfer");
  }

  return { transferId: String(data.id) };
}
