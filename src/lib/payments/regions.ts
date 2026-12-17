import type { PaymentProviderName } from "./types";

export interface RegionPayoutConfig {
  countryCode: string;
  currency: string;
  recommendedProvider: PaymentProviderName;
  supportedProviders: PaymentProviderName[];
  reason: string;
}

const STRIPE_COUNTRIES: Record<string, string> = {
  US: "USD",
  GB: "GBP",
  CA: "CAD",
  AU: "AUD",
  NZ: "NZD",
  IE: "EUR",
  DE: "EUR",
  FR: "EUR",
  NL: "EUR",
  ES: "EUR",
  IT: "EUR",
  BE: "EUR",
  AT: "EUR",
  PT: "EUR",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  CH: "CHF",
  SG: "SGD",
  JP: "JPY",
};

const AFRICA_CURRENCIES: Record<string, string> = {
  NG: "NGN",
  GH: "GHS",
  KE: "KES",
  ZA: "ZAR",
  UG: "UGX",
  ZM: "ZMW",
  TZ: "TZS",
  RW: "RWF",
};

export function getRegionPayoutConfig(rawCountry?: string | null): RegionPayoutConfig {
  const countryCode = (rawCountry || "US").trim().toUpperCase().slice(0, 2);

  if (STRIPE_COUNTRIES[countryCode]) {
    return {
      countryCode,
      currency: STRIPE_COUNTRIES[countryCode],
      recommendedProvider: "STRIPE",
      supportedProviders: ["STRIPE", "BACHS"],
      reason: `Stripe Connect Express is recommended for ${countryCode} (${STRIPE_COUNTRIES[countryCode]} bank payouts), with Bachs available for global/multi-currency.`,
    };
  }

  if (AFRICA_CURRENCIES[countryCode]) {
    return {
      countryCode,
      currency: AFRICA_CURRENCIES[countryCode],
      recommendedProvider: "BACHS",
      supportedProviders: ["BACHS", "FLUTTERWAVE"],
      reason: `Bachs and Flutterwave are recommended for ${countryCode} (${AFRICA_CURRENCIES[countryCode]} local bank, mobile money, and global payouts).`,
    };
  }

  return {
    countryCode,
    currency: "USD",
    recommendedProvider: "BACHS",
    supportedProviders: ["BACHS", "FLUTTERWAVE", "STRIPE"],
    reason: `Bachs is recommended for ${countryCode} with multi-currency and global payout support.`,
  };
}
