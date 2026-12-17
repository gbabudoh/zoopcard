"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Wallet,
  Plus,
  FileDown,
  Link2,
  Copy,
  Check,
  Megaphone,
  ArrowLeft,
} from "lucide-react";
import AdMediaUploader from "@/components/ads/AdMediaUploader";
import { getCountryOptions } from "@/lib/country-flag";
import { getRegionPayoutConfig } from "@/lib/payments/regions";

interface AdRailOrder {
  id: string;
  provider: "STRIPE" | "BACHS" | "FLUTTERWAVE";
  status: string;
  currency: string;
  grossAmount: number;
  platformFeeAmount: number;
  creatorNetAmount: number;
  paymentLinkUrl: string | null;
}

interface AdRailCampaign {
  id: string;
  title: string;
  body: string;
  clientName: string;
  clientEmail: string;
  destinationUrl: string;
  status: string;
  durationPreset: "ONE_WEEK" | "TWO_WEEKS" | "FOUR_WEEKS" | "CUSTOM";
  targetCardTypes: string[];
  impressionCount: number;
  clickCount: number;
  orders: AdRailOrder[];
}

export default function AdRailDashboard() {
  const [campaigns, setCampaigns] = useState<AdRailCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Payout account & location-based onboarding
  const [countryCode, setCountryCode] = useState("US");
  const countryOptions = useMemo(() => getCountryOptions(), []);
  const region = useMemo(() => getRegionPayoutConfig(countryCode), [countryCode]);
  const [selectedPayoutOption, setSelectedPayoutOption] = useState<
    "" | "STRIPE" | "FLUTTERWAVE" | "BACHS"
  >("");

  const [showAdvancedPayouts, setShowAdvancedPayouts] = useState(false);
  const [connectingStripe, setConnectingStripe] = useState(false);
  const [banks, setBanks] = useState<{ code: string; name: string }[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [savingLocalBank, setSavingLocalBank] = useState(false);
  const [bachsInput, setBachsInput] = useState("");
  const [savingBachs, setSavingBachs] = useState(false);

  const [stripeConnectId, setStripeConnectId] = useState("");
  const [bachsAccountId, setBachsAccountId] = useState("");
  const [flutterwaveSubaccountId, setFlutterwaveSubaccountId] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [savingPayout, setSavingPayout] = useState(false);

  // New campaign
  const [showForm, setShowForm] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [durationPreset, setDurationPreset] = useState<
    "ONE_WEEK" | "TWO_WEEKS" | "FOUR_WEEKS" | "CUSTOM"
  >("ONE_WEEK");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [targetCardTypes, setTargetCardTypes] = useState<string[]>([
    "OPEN",
    "CLOSED",
    "CIRCLE",
  ]);
  const [submitting, setSubmitting] = useState(false);

  // Payment link generator
  const [payingId, setPayingId] = useState<string | null>(null);
  const [provider, setProvider] = useState<"STRIPE" | "BACHS" | "FLUTTERWAVE">("BACHS");
  const [amountDollars, setAmountDollars] = useState("100");
  const [currency, setCurrency] = useState("USD");

  async function readJsonSafe(res: Response) {
    const text = await res.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return { error: `HTTP ${res.status}: ${text.slice(0, 140)}` };
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [campRes, payRes] = await Promise.all([
        fetch("/api/adrail/campaigns"),
        fetch("/api/adrail/payout-account"),
      ]);
      const campData = await readJsonSafe(campRes);
      const payData = await readJsonSafe(payRes);
      if (!campRes.ok) throw new Error(campData.error || `HTTP ${campRes.status} loading campaigns`);
      setCampaigns(campData.campaigns || []);

      if (payData.recommendation?.countryCode) {
        const c = payData.recommendation.countryCode;
        setCountryCode(c);
        if (!payData.account?.defaultCurrency) {
          setDefaultCurrency(getRegionPayoutConfig(c).currency);
        }
      }

      if (payData.account) {
        setStripeConnectId(payData.account.stripeConnectId || "");
        setBachsAccountId(payData.account.bachsAccountId || "");
        setBachsInput(payData.account.bachsAccountId || "");
        setFlutterwaveSubaccountId(payData.account.flutterwaveSubaccountId || "");
        setDefaultCurrency(payData.account.defaultCurrency || "USD");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load AdRAIL");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!region.supportedProviders.includes("FLUTTERWAVE")) {
      setBanks([]);
      return;
    }
    let cancelled = false;
    setLoadingBanks(true);
    setBankCode("");
    fetch(`/api/adrail/banks?country=${encodeURIComponent(countryCode)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.banks)) {
          setBanks(data.banks);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingBanks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [countryCode, region.supportedProviders]);

  function handleCountryChange(nextCountry: string) {
    setCountryCode(nextCountry);
    setSelectedPayoutOption("");
    const nextRegion = getRegionPayoutConfig(nextCountry);
    setDefaultCurrency(nextRegion.currency);
    setProvider(nextRegion.recommendedProvider);
  }

  async function handleConnectBachs(e: React.FormEvent) {
    e.preventDefault();
    setSavingBachs(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/adrail/payout-account/onboard-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "BACHS",
          countryCode,
          bachsAccountId: bachsInput,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Failed to connect Bachs account");
      setNotice("Bachs payout account connected!");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bachs setup failed");
    } finally {
      setSavingBachs(false);
    }
  }

  async function handleConnectStripe() {
    setConnectingStripe(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/adrail/payout-account/onboard-stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countryCode }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Failed to start Stripe Connect onboarding");
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stripe Connect error");
    } finally {
      setConnectingStripe(false);
    }
  }

  async function handleOnboardFlutterwaveBank(e: React.FormEvent) {
    e.preventDefault();
    setSavingLocalBank(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/adrail/payout-account/onboard-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "FLUTTERWAVE",
          countryCode,
          bankCode,
          accountNumber,
          businessName,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || "Failed to connect bank account");
      setNotice("Bank payout account connected via Flutterwave!");
      setBankCode("");
      setAccountNumber("");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bank setup failed");
    } finally {
      setSavingLocalBank(false);
    }
  }

  async function handleSavePayout(e: React.FormEvent) {
    e.preventDefault();
    setSavingPayout(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/adrail/payout-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stripeConnectId,
          bachsAccountId,
          flutterwaveSubaccountId,
          defaultCurrency,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save payout account");
      setNotice("Payout account saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingPayout(false);
    }
  }

  function toggleCardType(ct: string) {
    setTargetCardTypes((prev) =>
      prev.includes(ct) ? prev.filter((x) => x !== ct) : [...prev, ct]
    );
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/adrail/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          clientEmail,
          title,
          body,
          mediaUrl: mediaUrl || null,
          destinationUrl,
          durationPreset,
          startAt: startAt || null,
          endAt: endAt || null,
          targetCardTypes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create campaign");
      setShowForm(false);
      setClientName("");
      setClientEmail("");
      setTitle("");
      setBody("");
      setMediaUrl("");
      setDestinationUrl("");
      setNotice("AdRAIL campaign created! Generate a payment link to send to your client.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateLink(campaignId: string) {
    setError(null);
    setNotice(null);
    try {
      const amountCents = Math.round(Number(amountDollars) * 100);
      const res = await fetch(`/api/adrail/campaigns/${campaignId}/payment-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, amountCents, currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create payment link");
      setNotice(`Payment link ready (${provider}): ${data.paymentLinkUrl}`);
      setPayingId(null);
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Link generation error");
    }
  }

  function copyLink(id: string, url: string) {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  const grossPreview = Math.max(0, Number(amountDollars) || 0);
  const platformPreview = grossPreview * 0.35;
  const creatorPreview = grossPreview - platformPreview;

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 lg:p-10 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text-primary mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Zoopcard
            </Link>
            <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-accent" />
              AdRAIL Creator Monetization
            </h1>
            <p className="text-sm text-muted mt-1">
              Sell ads on your Open, Closed, and Circle rails. Zoopcard takes 35% + gateway fee; you keep the rest.
            </p>
          </div>

          <button
            onClick={() => setShowForm((v) => !v)}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            {showForm ? "Close Form" : "New AdRAIL Booking"}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-500">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-accent-tint border border-accent/30 text-sm text-text-primary break-all">
            {notice}
          </div>
        )}

        {/* Creator Benefits Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs font-bold text-accent uppercase">1. Monetize Your Rails</p>
            <p className="text-xs text-muted mt-1">
              Run image, video, or text ads across your Open, Closed, and Circle rail responses.
            </p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs font-bold text-accent uppercase">2. Keep 65% (- Gateway Fee)</p>
            <p className="text-xs text-muted mt-1">
              Clients pay via Stripe, Bachs, or Flutterwave links; ads auto-activate on settlement.
            </p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs font-bold text-accent uppercase">3. Export Client PDF Reports</p>
            <p className="text-xs text-muted mt-1">
              Download PDF reports with rates, clicks, country locations, and day/time metrics.
            </p>
          </div>
        </div>

        {/* Location-Based Payout Account Setup */}
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-text-primary flex items-center gap-2">
                <Wallet className="w-4 h-4 text-accent" />
                Payout Setup ({countryCode} · {region.currency})
              </h2>
              <p className="text-xs text-muted mt-0.5">{region.reason}</p>
            </div>

            {stripeConnectId || bachsAccountId || flutterwaveSubaccountId ? (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {stripeConnectId && (
                  <span className="px-2.5 py-1 rounded-full border font-semibold bg-green-500/10 border-green-500/30 text-green-600">
                    Stripe Connected
                  </span>
                )}
                {flutterwaveSubaccountId && (
                  <span className="px-2.5 py-1 rounded-full border font-semibold bg-green-500/10 border-green-500/30 text-green-600">
                    Local Bank Connected
                  </span>
                )}
                {bachsAccountId && (
                  <span className="px-2.5 py-1 rounded-full border font-semibold bg-green-500/10 border-green-500/30 text-green-600">
                    Bachs Connected
                  </span>
                )}
              </div>
            ) : (
              <span className="px-2.5 py-1 rounded-full border text-xs font-semibold bg-subtle border-border text-muted">
                Not connected
              </span>
            )}
          </div>

          {/* Step 1: Country | Step 2: Select Payment Option */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="adrail-country"
                className="block text-xs font-medium text-muted mb-1"
              >
                1. Country
              </label>
              <select
                id="adrail-country"
                value={countryCode}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-border text-xs font-semibold text-text-primary"
              >
                {countryOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="adrail-payout-option"
                className="block text-xs font-medium text-muted mb-1"
              >
                2. Payout Option
              </label>
              <select
                id="adrail-payout-option"
                value={selectedPayoutOption}
                onChange={(e) =>
                  setSelectedPayoutOption(
                    e.target.value as "" | "STRIPE" | "FLUTTERWAVE" | "BACHS"
                  )
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-border text-xs font-semibold text-text-primary"
              >
                <option value="">Select option</option>
                {region.supportedProviders.includes("STRIPE") && (
                  <option value="STRIPE">
                    Bank Account Payouts — Stripe ({region.currency})
                    {region.recommendedProvider === "STRIPE" ? " (Recommended)" : ""}
                  </option>
                )}
                {region.supportedProviders.includes("FLUTTERWAVE") && (
                  <option value="FLUTTERWAVE">
                    Local Bank Payouts — Flutterwave ({region.currency})
                    {region.recommendedProvider === "FLUTTERWAVE" ? " (Recommended)" : ""}
                  </option>
                )}
                {region.supportedProviders.includes("BACHS") && (
                  <option value="BACHS">
                    Global / Multi-Currency Payouts — Bachs
                    {region.recommendedProvider === "BACHS" ? " (Recommended)" : ""}
                  </option>
                )}
              </select>
            </div>
          </div>

          {/* Step 3: Show ONLY the selected payout option */}
          {selectedPayoutOption === "STRIPE" &&
            region.supportedProviders.includes("STRIPE") && (
              <div className="p-4 rounded-xl bg-subtle border border-border space-y-2.5">
                <p className="text-xs font-bold text-text-primary">
                  Direct Bank Payouts via Stripe ({region.currency})
                </p>
                <p className="text-xs text-muted">
                  Connect your {countryCode} bank account securely via Stripe to receive automatic 65% payouts.
                </p>
                <button
                  type="button"
                  disabled={connectingStripe}
                  onClick={handleConnectStripe}
                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
                >
                  {connectingStripe
                    ? "Redirecting..."
                    : stripeConnectId
                      ? "Manage Stripe Payout Account"
                      : "Set Up Bank Payouts"}
                </button>
              </div>
            )}

          {selectedPayoutOption === "FLUTTERWAVE" &&
            region.supportedProviders.includes("FLUTTERWAVE") && (
              <form
                onSubmit={handleOnboardFlutterwaveBank}
                className="p-4 rounded-xl bg-subtle border border-border space-y-2.5"
              >
                <p className="text-xs font-bold text-text-primary">
                  Local Bank Payouts ({region.currency})
                </p>
                <p className="text-xs text-muted">
                  Choose your bank and enter your account number to receive {region.currency} payouts.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {banks.length > 0 ? (
                    <select
                      required
                      value={bankCode}
                      onChange={(e) => setBankCode(e.target.value)}
                      className="px-2.5 py-2 rounded-lg bg-card border border-border text-xs text-text-primary"
                    >
                      <option value="">
                        {loadingBanks ? "Loading banks..." : "Select your bank"}
                      </option>
                      {banks.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      placeholder="Bank / Sort Code"
                      value={bankCode}
                      onChange={(e) => setBankCode(e.target.value)}
                      className="px-2.5 py-2 rounded-lg bg-card border border-border text-xs text-text-primary"
                    />
                  )}
                  <input
                    required
                    placeholder="Account Number"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-card border border-border text-xs text-text-primary"
                  />
                  <input
                    placeholder="Account / Business Name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-card border border-border text-xs text-text-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingLocalBank}
                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
                >
                  {savingLocalBank ? "Connecting Bank..." : "Connect Bank Account"}
                </button>
              </form>
            )}

          {selectedPayoutOption === "BACHS" &&
            region.supportedProviders.includes("BACHS") && (
              <form
                onSubmit={handleConnectBachs}
                className="p-4 rounded-xl bg-subtle border border-border space-y-2.5"
              >
                <p className="text-xs font-bold text-text-primary">
                  Global &amp; Multi-Currency Payouts (Bachs)
                </p>
                <p className="text-xs text-muted">
                  Receive USD, local currency, mobile money, or USDT/USDC transfers via Bachs.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    required
                    placeholder="Bachs Account ID (acct_...)"
                    value={bachsInput}
                    onChange={(e) => setBachsInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-card border border-border text-xs text-text-primary"
                  />
                  <button
                    type="submit"
                    disabled={savingBachs}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
                  >
                    {savingBachs
                      ? "Connecting..."
                      : bachsAccountId
                        ? "Update Bachs Account"
                        : "Connect Bachs Account"}
                  </button>
                </div>
              </form>
            )}
        </div>

        {/* Create Campaign Form */}
        {showForm && (
          <form
            onSubmit={handleCreateCampaign}
            className="bg-card border border-border rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-text-primary">
              Create AdRAIL Booking
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                required
                placeholder="Advertiser / Client Name"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
              <input
                required
                type="email"
                placeholder="Advertiser Email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
              <input
                required
                placeholder="Ad Headline"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
              <input
                required
                type="url"
                placeholder="Destination URL (https://...)"
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
            </div>

            <textarea
              required
              rows={2}
              placeholder="Ad Copy"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
            />

            <AdMediaUploader mediaUrl={mediaUrl} onChange={setMediaUrl} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Duration</label>
                <select
                  value={durationPreset}
                  onChange={(e) =>
                    setDurationPreset(
                      e.target.value as "ONE_WEEK" | "TWO_WEEKS" | "FOUR_WEEKS" | "CUSTOM"
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
                >
                  <option value="ONE_WEEK">1 Week</option>
                  <option value="TWO_WEEKS">2 Weeks</option>
                  <option value="FOUR_WEEKS">4 Weeks</option>
                  <option value="CUSTOM">Flexible Custom Dates</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">
                  Rail Placements
                </label>
                <div className="flex flex-wrap gap-2">
                  {["OPEN", "CLOSED", "CIRCLE"].map((ct) => (
                    <button
                      type="button"
                      key={ct}
                      onClick={() => toggleCardType(ct)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        targetCardTypes.includes(ct)
                          ? "bg-accent-tint border-accent text-accent"
                          : "bg-subtle border-border text-muted"
                      }`}
                    >
                      {ct}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {durationPreset === "CUSTOM" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
                />
                <input
                  required
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
                />
              </div>
            )}

            <button
              disabled={submitting}
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold"
            >
              {submitting ? "Creating..." : "Create AdRAIL Booking"}
            </button>
          </form>
        )}

        {/* Campaigns */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-muted">Loading your AdRAIL bookings...</div>
          ) : campaigns.length === 0 ? (
            <div className="p-6 text-sm text-muted">
              No AdRAIL bookings yet. Create one to generate a client payment link and PDF report.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {campaigns.map((c) => {
                const latestOrder = c.orders[0];
                return (
                  <div key={c.id} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-text-primary">{c.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-subtle border border-border text-text-primary">
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-0.5">
                          Client: {c.clientName} ({c.clientEmail}) ·{" "}
                          {c.targetCardTypes.join(", ")} · {c.durationPreset}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setPayingId(payingId === c.id ? null : c.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-accent"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          Payment Link
                        </button>
                        {latestOrder?.paymentLinkUrl && (
                          <button
                            onClick={() => copyLink(c.id, latestOrder.paymentLinkUrl!)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                          >
                            {copiedId === c.id ? (
                              <Check className="w-3.5 h-3.5 text-green-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            Copy Link
                          </button>
                        )}
                        <a
                          href={`/api/adrail/campaigns/${c.id}/pdf`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          Download PDF Report
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                      <span>Impressions: {c.impressionCount.toLocaleString()}</span>
                      <span>Clicks: {c.clickCount.toLocaleString()}</span>
                      {latestOrder && (
                        <span>
                          Rate: {latestOrder.currency}{" "}
                          {(latestOrder.grossAmount / 100).toFixed(2)} · Your Net:{" "}
                          {latestOrder.currency}{" "}
                          {(latestOrder.creatorNetAmount / 100).toFixed(2)} (
                          {latestOrder.status})
                        </span>
                      )}
                    </div>

                    {payingId === c.id && (
                      <div className="p-3 rounded-xl bg-subtle border border-border space-y-2">
                        <div className="flex flex-wrap items-end gap-3">
                          <div>
                            <label className="block text-[11px] text-muted mb-1">Provider</label>
                            <select
                              value={provider}
                              onChange={(e) =>
                                setProvider(
                                  e.target.value as "STRIPE" | "BACHS" | "FLUTTERWAVE"
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary"
                            >
                              <option value="BACHS">Bachs (bachs.io)</option>
                              <option value="STRIPE">Stripe</option>
                              <option value="FLUTTERWAVE">Flutterwave</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-muted mb-1">Rate</label>
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              value={amountDollars}
                              onChange={(e) => setAmountDollars(e.target.value)}
                              className="w-28 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-muted mb-1">Currency</label>
                            <input
                              value={currency}
                              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                              className="w-20 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary"
                            />
                          </div>
                          <button
                            onClick={() => handleGenerateLink(c.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold"
                          >
                            Generate Link
                          </button>
                        </div>
                        <p className="text-[11px] text-muted">
                          Split preview: Zoopcard 35% ({currency} {platformPreview.toFixed(2)})
                          + gateway fee · Your share ({currency} {creatorPreview.toFixed(2)} minus
                          gateway fee)
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
