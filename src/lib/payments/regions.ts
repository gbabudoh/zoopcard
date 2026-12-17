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
  FI: "EUR",
  LU: "EUR",
  GR: "EUR",
  MT: "EUR",
  CY: "EUR",
  SK: "EUR",
  SI: "EUR",
  EE: "EUR",
  LV: "EUR",
  LT: "EUR",
  HR: "EUR",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  CH: "CHF",
  PL: "PLN",
  CZ: "CZK",
  RO: "RON",
  HU: "HUF",
  BG: "BGN",
  SG: "SGD",
  JP: "JPY",
  HK: "HKD",
  AE: "AED",
  BR: "BRL",
  MX: "MXN",
  MY: "MYR",
  TH: "THB",
};

const FLUTTERWAVE_COUNTRIES: Record<string, string> = {
  NG: "NGN",
  GH: "GHS",
  KE: "KES",
  ZA: "ZAR",
  UG: "UGX",
  ZM: "ZMW",
  TZ: "TZS",
  RW: "RWF",
  CI: "XOF",
  SN: "XOF",
  CM: "XAF",
  EG: "EGP",
};

export function getRegionPayoutConfig(rawCountry?: string | null): RegionPayoutConfig {
  const countryCode = (rawCountry || "US").trim().toUpperCase().slice(0, 2);

  if (STRIPE_COUNTRIES[countryCode]) {
    const currency = STRIPE_COUNTRIES[countryCode];
    return {
      countryCode,
      currency,
      recommendedProvider: "STRIPE",
      supportedProviders: ["STRIPE", "BACHS"],
      reason: `Bank payouts via Stripe (${currency}) or global multi-currency payouts via Bachs are available for ${countryCode}.`,
    };
  }

  if (FLUTTERWAVE_COUNTRIES[countryCode]) {
    const currency = FLUTTERWAVE_COUNTRIES[countryCode];
    return {
      countryCode,
      currency,
      recommendedProvider: "FLUTTERWAVE",
      supportedProviders: ["FLUTTERWAVE", "BACHS"],
      reason: `Local bank payouts (${currency}) and Bachs (bank, mobile money, or multi-currency) are available for ${countryCode}.`,
    };
  }

  return {
    countryCode,
    currency: "USD",
    recommendedProvider: "BACHS",
    supportedProviders: ["BACHS"],
    reason: `Global multi-currency payouts via Bachs (USD, bank, or stablecoins) are available for ${countryCode}.`,
  };
}
