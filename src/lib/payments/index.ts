import { createBachsCheckout, verifyBachsWebhook } from "./bachs";
import { createFlutterwaveCheckout, verifyFlutterwaveWebhook } from "./flutterwave";
import { createStripeCheckout, verifyStripeWebhook } from "./stripe";
import type {
  CheckoutLinkResult,
  CreateCheckoutInput,
  PaymentProviderName,
  VerifiedWebhookEvent,
} from "./types";

export * from "./types";

export function normalizeProvider(raw: string): PaymentProviderName | null {
  const upper = raw.trim().toUpperCase();
  if (upper === "STRIPE" || upper === "BACHS" || upper === "FLUTTERWAVE") {
    return upper;
  }
  return null;
}

export async function createPaymentLink(
  provider: PaymentProviderName,
  input: CreateCheckoutInput
): Promise<CheckoutLinkResult> {
  switch (provider) {
    case "STRIPE":
      return createStripeCheckout(input);
    case "BACHS":
      return createBachsCheckout(input);
    case "FLUTTERWAVE":
      return createFlutterwaveCheckout(input);
  }
}

export function verifyProviderWebhook(
  provider: PaymentProviderName,
  rawBody: string,
  headers: Headers
): VerifiedWebhookEvent {
  switch (provider) {
    case "STRIPE":
      return verifyStripeWebhook(rawBody, headers);
    case "BACHS":
      return verifyBachsWebhook(rawBody, headers);
    case "FLUTTERWAVE":
      return verifyFlutterwaveWebhook(rawBody, headers);
  }
}
