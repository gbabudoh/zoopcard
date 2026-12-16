import crypto from "crypto";

export type PaymentProviderName = "STRIPE" | "BACHS" | "FLUTTERWAVE";

export interface CreateCheckoutInput {
  orderId: string;
  campaignId: string;
  kind: "ADSLOT" | "ADRAIL";
  title: string;
  clientEmail: string;
  clientName: string;
  grossAmount: number; // Minor units (cents / kobo)
  currency: string;
  platformFeeAmount: number;
  creatorNetAmount: number;
  creatorSplitAccountId?: string | null;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutLinkResult {
  providerSessionId: string;
  paymentLinkUrl: string;
}

export interface VerifiedWebhookEvent {
  provider: PaymentProviderName;
  eventType: string;
  orderId?: string;
  providerSessionId?: string;
  providerPaymentId?: string;
  paid: boolean;
}

/**
 * Computes the AdRAIL revenue split:
 * Zoopcard takes 35% commission + payment gateway fee; creator receives the rest.
 */
export function calculateAdRailSplit(grossAmount: number, gatewayFeeAmount = 0) {
  const safeGross = Math.max(0, Math.round(grossAmount));
  const safeFee = Math.max(0, Math.round(gatewayFeeAmount));
  const platformCommission = Math.round(safeGross * 0.35);
  const platformFeeAmount = Math.min(safeGross, platformCommission + safeFee);
  const creatorNetAmount = Math.max(0, safeGross - platformFeeAmount);

  return {
    grossAmount: safeGross,
    gatewayFeeAmount: safeFee,
    platformFeeAmount,
    creatorNetAmount,
  };
}

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
