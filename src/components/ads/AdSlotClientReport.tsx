"use client";

import { useEffect, useState } from "react";
import { Lock, BarChart3, Globe, MousePointerClick, Eye } from "lucide-react";

interface ReportPayload {
  campaign: {
    id: string;
    title: string;
    clientName: string;
    status: string;
    durationPreset: string;
    targetCardTypes: string[];
    startAt: string | null;
    endAt: string | null;
    impressionCount: number;
    clickCount: number;
    ctr: number;
  };
  byCountry: { countryCode: string; impressions: number; clicks: number }[];
  byDay: { date: string; impressions: number; clicks: number }[];
}

export default function AdSlotClientReport({ token }: { token: string }) {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportPayload | null>(null);

  async function loadMetrics() {
    setLoading(true);
    try {
      const res = await fetch(`/api/adslot/report/${token}/metrics`);
      if (res.status === 401) {
        setUnlocked(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load report");
      setReport(data);
      setUnlocked(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load report");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMetrics();
  }, [token]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/adslot/report/${token}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Invalid PIN");
      return;
    }
    await loadMetrics();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <p className="text-sm text-muted">Loading AdSLOT report...</p>
      </div>
    );
  }

  if (!unlocked || !report) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <form
          onSubmit={handleVerify}
          className="w-full max-w-sm bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-accent-tint text-accent flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-text-primary">AdSLOT Analytics</h1>
              <p className="text-xs text-muted">Enter your 6-digit campaign PIN</p>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <input
            type="password"
            inputMode="numeric"
            maxLength={12}
            required
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary tracking-widest text-center"
          />

          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-accent text-white text-sm font-semibold"
          >
            Unlock Campaign Metrics
          </button>
        </form>
      </div>
    );
  }

  const { campaign, byCountry, byDay } = report;

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 lg:p-10 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6">
        <div className="bg-card border border-border rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-accent uppercase tracking-wider">
              Zoopcard AdSLOT Client Report
            </p>
            <h1 className="text-2xl font-bold text-text-primary mt-1">{campaign.title}</h1>
            <p className="text-xs text-muted mt-1">
              {campaign.clientName} · Placements: {campaign.targetCardTypes.join(", ")} ·
              Status: {campaign.status}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary">
            {campaign.durationPreset}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs text-muted flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-accent" /> Impressions
            </p>
            <p className="text-2xl font-bold text-text-primary mt-1">
              {campaign.impressionCount.toLocaleString()}
            </p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs text-muted flex items-center gap-1.5">
              <MousePointerClick className="w-4 h-4 text-accent" /> Clicks
            </p>
            <p className="text-2xl font-bold text-text-primary mt-1">
              {campaign.clickCount.toLocaleString()}
            </p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-xs text-muted flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-accent" /> CTR
            </p>
            <p className="text-2xl font-bold text-text-primary mt-1">{campaign.ctr}%</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-3">
              <Globe className="w-4 h-4 text-accent" /> Performance by Country
            </h2>
            {byCountry.length === 0 ? (
              <p className="text-xs text-muted">No country traffic recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {byCountry.map((row) => (
                  <div
                    key={row.countryCode}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-0"
                  >
                    <span className="font-semibold text-text-primary">{row.countryCode}</span>
                    <span className="text-muted">
                      {row.impressions.toLocaleString()} impr · {row.clicks.toLocaleString()} clicks
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-text-primary mb-3">Daily Breakdown</h2>
            {byDay.length === 0 ? (
              <p className="text-xs text-muted">No daily activity recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {byDay.map((row) => (
                  <div
                    key={row.date}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-0"
                  >
                    <span className="font-medium text-text-primary">{row.date}</span>
                    <span className="text-muted">
                      {row.impressions.toLocaleString()} impr · {row.clicks.toLocaleString()} clicks
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
