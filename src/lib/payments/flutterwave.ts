import {
  type CheckoutLinkResult,
  type CreateCheckoutInput,
  type VerifiedWebhookEvent,
  safeTimingEqual,
} from "./types";

export async function createFlutterwaveCheckout(
  input: CreateCheckoutInput
): Promise<CheckoutLinkResult> {
  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("FLUTTERWAVE_SECRET_KEY is not configured");
  }

  const payload: Record<string, unknown> = {
    tx_ref: input.orderId,
    amount: Number((input.grossAmount / 100).toFixed(2)),
    currency: input.currency.toUpperCase(),
    redirect_url: input.successUrl,
    customer: {
      email: input.clientEmail,
      name: input.clientName,
    },
    customizations: {
      title: "Zoopcard Advertising",
      description: input.title,
    },
    meta: {
      orderId: input.orderId,
      campaignId: input.campaignId,
      kind: input.kind,
    },
  };

  if (input.kind === "ADRAIL" && input.creatorSplitAccountId) {
    payload.subaccounts = [
      {
        id: input.creatorSplitAccountId,
        transaction_charge_type: "flat",
        transaction_charge: Number((input.platformFeeAmount / 100).toFixed(2)),
      },
    ];
  }

  const res = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  const link = data?.data?.link;
  if (!res.ok || data?.status !== "success" || !link) {
    throw new Error(data?.message || "Failed to create Flutterwave payment link");
  }

  return {
    providerSessionId: input.orderId,
    paymentLinkUrl: String(link),
  };
}

export function verifyFlutterwaveWebhook(
  rawBody: string,
  headers: Headers
): VerifiedWebhookEvent {
  const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  const sigHeader = headers.get("verif-hash");
  if (!secretHash || !sigHeader || !safeTimingEqual(secretHash, sigHeader)) {
    throw new Error("Invalid Flutterwave webhook signature");
  }

  const event = JSON.parse(rawBody);
  const data = event?.data ?? {};
  const eventType = String(event?.event || "unknown");
  const paid =
    eventType === "charge.completed" &&
    String(data?.status || "").toLowerCase() === "successful";

  return {
    provider: "FLUTTERWAVE",
    eventType,
    orderId: data?.tx_ref || data?.meta?.orderId,
    providerSessionId: data?.tx_ref,
    providerPaymentId: data?.id ? String(data.id) : undefined,
    paid,
  };
}
