"use client";

import { useEffect, useState } from "react";
import {
  Users,
  MessageSquare,
  Heart,
  Eye,
  ShieldCheck,
  Clock,
  Loader2,
} from "lucide-react";

interface AnalyticsData {
  kpis: {
    totalUsers: number;
    suspendedUsers: number;
    verifiedUsers: number;
    totalZoops: number;
    totalCards: number;
    pendingApprovals: number;
    totalLikes: number;
    totalRezoops: number;
    totalViews: number;
  };
  cardTypeBreakdown: { cardType: string; count: number }[];
}

export default function AdminOverview() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then(async (res) => {
        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          throw new Error(payload?.error ?? "Unable to load analytics");
        }
        return res.json();
      })
      .then((json: AnalyticsData) => setData(json))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6 text-sm text-badge-closed-text">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted py-12">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading platform analytics...
      </div>
    );
  }

  const { kpis, cardTypeBreakdown } = data;
  const cards = [
    { label: "Total Accounts", value: kpis.totalUsers, sub: `${kpis.suspendedUsers} suspended`, icon: Users },
    { label: "Verified Accounts", value: kpis.verifiedUsers, sub: "Earned trust", icon: ShieldCheck },
    { label: "Total Zoops", value: kpis.totalZoops, sub: `${kpis.totalCards} rail cards`, icon: MessageSquare },
    { label: "Total Likes & Re-zoops", value: kpis.totalLikes + kpis.totalRezoops, sub: `${kpis.totalRezoops} re-zoops`, icon: Heart },
    { label: "Total Views", value: kpis.totalViews, sub: "Platform impressions", icon: Eye },
    { label: "Pending Closed Approvals", value: kpis.pendingApprovals, sub: "Awaiting author review", icon: Clock },
  ];

  const totalTyped = cardTypeBreakdown.reduce((sum, r) => sum + r.count, 0) || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Platform Overview &amp; Analytics
        </h1>
        <p className="text-sm text-muted mt-1">
          Real-time health, account activity, and card-rail distribution across zoopcard.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((kpi) => (
          <div key={kpi.label} className="bg-card border border-border rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                {kpi.label}
              </span>
              <kpi.icon className="w-4 h-4 text-accent" />
            </div>
            <p className="text-3xl font-bold tracking-tight text-text-primary">
              {kpi.value.toLocaleString()}
            </p>
            <p className="text-xs text-muted">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Card Type Distribution */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-text-primary">Card-Type Distribution</h2>
          <p className="text-xs text-muted mt-0.5">
            How conversations are structured across Open, Closed, Circle, and Direct cards.
          </p>
        </div>

        {cardTypeBreakdown.length === 0 ? (
          <p className="text-xs text-muted">No zoops recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {cardTypeBreakdown.map((item) => {
              const pct = Math.round((item.count / totalTyped) * 100);
              return (
                <div key={item.cardType} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{item.cardType}</span>
                    <span className="text-muted">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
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
