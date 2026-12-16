"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Plus,
  Link2,
  KeyRound,
  Copy,
  Check,
  Pause,
  Play,
  ExternalLink,
} from "lucide-react";
import AdMediaUploader from "@/components/ads/AdMediaUploader";

interface AdOrderItem {
  id: string;
  provider: "STRIPE" | "BACHS" | "FLUTTERWAVE";
  status: string;
  currency: string;
  grossAmount: number;
  paymentLinkUrl: string | null;
}

interface AdCampaignItem {
  id: string;
  title: string;
  body: string;
  clientName: string;
  clientEmail: string;
  destinationUrl: string;
  ctaLabel: string;
  status: string;
  durationPreset: "ONE_WEEK" | "TWO_WEEKS" | "FOUR_WEEKS" | "CUSTOM";
  targetCardTypes: string[];
  targetCountries: string[];
  startAt: string | null;
  endAt: string | null;
  reportToken: string;
  impressionCount: number;
  clickCount: number;
  orders: AdOrderItem[];
}

export default function AdSlotConsole() {
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Learn more");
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
  const [targetCountries, setTargetCountries] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Payment link modal/inline state
  const [payingCampaignId, setPayingCampaignId] = useState<string | null>(null);
  const [payProvider, setPayProvider] = useState<"STRIPE" | "BACHS" | "FLUTTERWAVE">("BACHS");
  const [payAmountDollars, setPayAmountDollars] = useState("150");
  const [payCurrency, setPayCurrency] = useState("USD");

  async function loadCampaigns() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/adslot/campaigns");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setCampaigns(data.campaigns || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCampaigns();
  }, []);

  function toggleCardType(ct: string) {
    setTargetCardTypes((prev) =>
      prev.includes(ct) ? prev.filter((x) => x !== ct) : [...prev, ct]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setBannerInfo(null);
    try {
      const res = await fetch("/api/admin/adslot/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          clientEmail,
          title,
          body,
          mediaUrl: mediaUrl || null,
          destinationUrl,
          ctaLabel,
          durationPreset,
          startAt: startAt || null,
          endAt: endAt || null,
          targetCardTypes,
          targetCountries: targetCountries
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create campaign");

      const fullReportUrl = `${window.location.origin}${data.reportPath}`;
      setBannerInfo(
        `Campaign created! Client Analytics Link: ${fullReportUrl} | PIN: ${data.pin}`
      );
      setShowCreate(false);
      setClientName("");
      setClientEmail("");
      setTitle("");
      setBody("");
      setMediaUrl("");
      setDestinationUrl("");
      await loadCampaigns();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGeneratePaymentLink(campaignId: string) {
    setError(null);
    try {
      const amountCents = Math.round(Number(payAmountDollars) * 100);
      const res = await fetch(`/api/admin/adslot/campaigns/${campaignId}/payment-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: payProvider,
          amountCents,
          currency: payCurrency,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate link");
      setBannerInfo(`Payment link (${payProvider}): ${data.paymentLinkUrl}`);
      setPayingCampaignId(null);
      await loadCampaigns();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment link error");
    }
  }

  async function handleResetPin(campaignId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/admin/adslot/campaigns/${campaignId}/pin`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset PIN");
      const fullUrl = `${window.location.origin}${data.reportPath}`;
      setBannerInfo(`New PIN generated! Link: ${fullUrl} | PIN: ${data.pin}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PIN reset failed");
    }
  }

  async function handleStatusToggle(c: AdCampaignItem) {
    const nextStatus = c.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    try {
      const res = await fetch(`/api/admin/adslot/campaigns/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) await loadCampaigns();
    } catch {
      // ignore
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  const totalImpressions = campaigns.reduce((a, c) => a + c.impressionCount, 0);
  const totalClicks = campaigns.reduce((a, c) => a + c.clickCount, 0);
  const activeCount = campaigns.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-accent" />
            AdSLOT Engine
          </h1>
          <p className="text-sm text-muted mt-1">
            Manage platform ads across Open, Closed, and Circle cards with Stripe, Bachs, and Flutterwave payment links.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:opacity-95 transition"
        >
          <Plus className="w-4 h-4" />
          {showCreate ? "Close Form" : "New AdSLOT Campaign"}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Active Campaigns</p>
          <p className="text-2xl font-bold text-text-primary mt-1">{activeCount}</p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Total Impressions</p>
          <p className="text-2xl font-bold text-text-primary mt-1">
            {totalImpressions.toLocaleString()}
          </p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Total Clicks</p>
          <p className="text-2xl font-bold text-text-primary mt-1">
            {totalClicks.toLocaleString()}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-500">
          {error}
        </div>
      )}

      {bannerInfo && (
        <div className="p-3.5 rounded-xl bg-accent-tint border border-accent/30 text-sm text-text-primary flex items-center justify-between gap-3">
          <span className="break-all font-medium">{bannerInfo}</span>
          <button
            onClick={() => copyText("banner", bannerInfo)}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-card border border-border text-xs font-semibold"
          >
            {copiedKey === "banner" ? "Copied" : "Copy"}
          </button>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-card border border-border rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-text-primary">Create AdSLOT Campaign</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              required
              placeholder="Client / Brand Name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
            />
            <input
              required
              type="email"
              placeholder="Client Email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
            />
            <input
              required
              placeholder="Ad Headline / Title"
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
            placeholder="Ad Copy / Description"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary"
          />

          <AdMediaUploader mediaUrl={mediaUrl} onChange={setMediaUrl} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Time Limit</label>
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
              <label className="block text-xs font-medium text-muted mb-1">CTA Button</label>
              <input
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Countries (comma-separated, blank = global)
              </label>
              <input
                placeholder="US, GB, NG"
                value={targetCountries}
                onChange={(e) => setTargetCountries(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              />
            </div>
          </div>

          {durationPreset === "CUSTOM" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Start Date</label>
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">End Date</label>
                <input
                  required
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary"
                />
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-muted mb-2">Target Card Placements</p>
            <div className="flex flex-wrap gap-2">
              {["OPEN", "CLOSED", "CIRCLE"].map((ct) => {
                const active = targetCardTypes.includes(ct);
                return (
                  <button
                    type="button"
                    key={ct}
                    onClick={() => toggleCardType(ct)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      active
                        ? "bg-accent-tint border-accent text-accent"
                        : "bg-subtle border-border text-muted"
                    }`}
                  >
                    {ct} CARD
                  </button>
                );
              })}
            </div>
          </div>

          <button
            disabled={submitting}
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create Campaign & Generate PIN"}
          </button>
        </form>
      )}

      {/* Campaigns List */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-muted">Loading AdSLOT campaigns...</div>
        ) : campaigns.length === 0 ? (
          <div className="p-6 text-sm text-muted">
            No AdSLOT campaigns yet. Click &ldquo;New AdSLOT Campaign&rdquo; to launch one.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {campaigns.map((c) => {
              const reportUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/adslot/report/${c.reportToken}`
                  : `/adslot/report/${c.reportToken}`;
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
                        <span className="text-xs text-muted">{c.durationPreset}</span>
                      </div>
                      <p className="text-xs text-muted mt-0.5">
                        {c.clientName} ({c.clientEmail}) · Targets:{" "}
                        {c.targetCardTypes.join(", ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() =>
                          setPayingCampaignId(payingCampaignId === c.id ? null : c.id)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-accent"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Payment Link
                      </button>
                      <button
                        onClick={() => copyText(c.id, reportUrl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                      >
                        {copiedKey === c.id ? (
                          <Check className="w-3.5 h-3.5 text-green-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Report Link
                      </button>
                      <button
                        onClick={() => handleResetPin(c.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Reset PIN
                      </button>
                      {(c.status === "ACTIVE" || c.status === "PAUSED") && (
                        <button
                          onClick={() => handleStatusToggle(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                        >
                          {c.status === "ACTIVE" ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" /> Resume
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <span>Impressions: {c.impressionCount.toLocaleString()}</span>
                    <span>Clicks: {c.clickCount.toLocaleString()}</span>
                    <span>
                      CTR:{" "}
                      {c.impressionCount > 0
                        ? ((c.clickCount / c.impressionCount) * 100).toFixed(2)
                        : "0.00"}
                      %
                    </span>
                    {latestOrder?.paymentLinkUrl && (
                      <a
                        href={latestOrder.paymentLinkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        Latest {latestOrder.provider} Link ({latestOrder.status})
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {payingCampaignId === c.id && (
                    <div className="p-3 rounded-xl bg-subtle border border-border flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-[11px] text-muted mb-1">Provider</label>
                        <select
                          value={payProvider}
                          onChange={(e) =>
                            setPayProvider(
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
                        <label className="block text-[11px] text-muted mb-1">Amount</label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={payAmountDollars}
                          onChange={(e) => setPayAmountDollars(e.target.value)}
                          className="w-28 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-muted mb-1">Currency</label>
                        <input
                          value={payCurrency}
                          onChange={(e) => setPayCurrency(e.target.value.toUpperCase())}
                          className="w-20 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-text-primary"
                        />
                      </div>
                      <button
                        onClick={() => handleGeneratePaymentLink(c.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold"
                      >
                        Create Link
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
