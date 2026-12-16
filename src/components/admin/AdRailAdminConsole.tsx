"use client";

import { useEffect, useState } from "react";
import {
  Layers,
  Pause,
  Play,
  Ban,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

interface AdminAdRailPayout {
  id: string;
  amount: number;
  currency: string;
  provider: string;
  status: "HELD" | "READY" | "PROCESSING" | "PAID" | "FAILED";
  providerTransferId: string | null;
}

interface AdminAdRailOrder {
  id: string;
  provider: string;
  status: string;
  currency: string;
  grossAmount: number;
  platformFeeAmount: number;
  creatorNetAmount: number;
  payout: AdminAdRailPayout | null;
}

interface AdminAdRailCampaign {
  id: string;
  title: string;
  body: string;
  clientName: string;
  clientEmail: string;
  destinationUrl: string;
  mediaUrl: string | null;
  status: string;
  durationPreset: string;
  targetCardTypes: string[];
  impressionCount: number;
  clickCount: number;
  creator: {
    id: string;
    username: string;
    displayName: string;
    email: string;
  } | null;
  orders: AdminAdRailOrder[];
}

interface SummaryStats {
  totalCampaigns: number;
  activeCampaigns: number;
  paidGrossMinor: number;
  platformEarnedMinor: number;
  creatorNetMinor: number;
}

export default function AdRailAdminConsole() {
  const [campaigns, setCampaigns] = useState<AdminAdRailCampaign[]>([]);
  const [summary, setSummary] = useState<SummaryStats | null>(null);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/adrail/campaigns");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load AdRAIL data");
      setCampaigns(data.campaigns || []);
      setSummary(data.summary || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function updateStatus(id: string, status: string) {
    setError(null);
    const res = await fetch(`/api/admin/adrail/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to update campaign status");
      return;
    }
    await load();
  }

  async function markPayoutPaid(campaignId: string, payoutId: string) {
    setError(null);
    const res = await fetch(`/api/admin/adrail/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payoutId, payoutStatus: "PAID" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to update payout");
      return;
    }
    await load();
  }

  const visible =
    filterStatus === "ALL"
      ? campaigns
      : campaigns.filter((c) => c.status === filterStatus);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
            <Layers className="w-6 h-6 text-accent" />
            AdRAIL Monitor
          </h1>
          <p className="text-sm text-muted mt-1">
            Monitor creator-sold AdRAIL campaigns, moderate creatives, and audit 35% + fee commissions &amp; creator payouts.
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-xl bg-card border border-border text-xs font-semibold text-text-primary"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING_PAYMENT">PENDING_PAYMENT</option>
          <option value="PAUSED">PAUSED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Active AdRAILs</p>
          <p className="text-2xl font-bold text-text-primary mt-1">
            {summary?.activeCampaigns ?? 0} / {summary?.totalCampaigns ?? 0}
          </p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Paid Gross Volume</p>
          <p className="text-2xl font-bold text-text-primary mt-1">
            ${((summary?.paidGrossMinor ?? 0) / 100).toFixed(2)}
          </p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Zoopcard 35% + Fee</p>
          <p className="text-2xl font-bold text-accent mt-1">
            ${((summary?.platformEarnedMinor ?? 0) / 100).toFixed(2)}
          </p>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-xs font-medium text-muted uppercase">Creator Net Share</p>
          <p className="text-2xl font-bold text-text-primary mt-1">
            ${((summary?.creatorNetMinor ?? 0) / 100).toFixed(2)}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-500">
          {error}
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-muted">Loading AdRAIL activity...</div>
        ) : visible.length === 0 ? (
          <div className="p-6 text-sm text-muted">No AdRAIL campaigns match this filter.</div>
        ) : (
          <div className="divide-y divide-border">
            {visible.map((c) => {
              const latestOrder = c.orders[0];
              const ctr =
                c.impressionCount > 0
                  ? ((c.clickCount / c.impressionCount) * 100).toFixed(2)
                  : "0.00";

              return (
                <div key={c.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary">{c.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-subtle border border-border text-text-primary">
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted mt-0.5">
                        Creator:{" "}
                        <strong className="text-text-primary">
                          @{c.creator?.username || "unknown"}
                        </strong>{" "}
                        ({c.creator?.email || "—"}) · Client: {c.clientName} ({c.clientEmail})
                      </p>
                      <p className="text-xs text-text-secondary mt-1">{c.body}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={c.destinationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                      >
                        Visit URL <ExternalLink className="w-3 h-3" />
                      </a>
                      {c.status === "ACTIVE" ? (
                        <button
                          onClick={() => updateStatus(c.id, "PAUSED")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                        >
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </button>
                      ) : c.status === "PAUSED" ? (
                        <button
                          onClick={() => updateStatus(c.id, "ACTIVE")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-subtle border border-border text-xs font-semibold text-text-primary"
                        >
                          <Play className="w-3.5 h-3.5" /> Resume
                        </button>
                      ) : null}
                      {c.status !== "CANCELLED" && (
                        <button
                          onClick={() => updateStatus(c.id, "CANCELLED")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-500"
                        >
                          <Ban className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                      {latestOrder?.payout &&
                        latestOrder.payout.status !== "PAID" && (
                          <button
                            onClick={() =>
                              markPayoutPaid(c.id, latestOrder.payout!.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Payout Paid
                          </button>
                        )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <span>Placements: {c.targetCardTypes.join(", ")}</span>
                    <span>Impressions: {c.impressionCount.toLocaleString()}</span>
                    <span>Clicks: {c.clickCount.toLocaleString()}</span>
                    <span>CTR: {ctr}%</span>
                    {latestOrder && (
                      <span>
                        Order ({latestOrder.provider} · {latestOrder.status}):{" "}
                        {latestOrder.currency}{" "}
                        {(latestOrder.grossAmount / 100).toFixed(2)} | Zoopcard:{" "}
                        {(latestOrder.platformFeeAmount / 100).toFixed(2)} | Creator:{" "}
                        {(latestOrder.creatorNetAmount / 100).toFixed(2)}
                        {latestOrder.payout
                          ? ` | Payout: ${latestOrder.payout.status}`
                          : ""}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
