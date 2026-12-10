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
  Activity,
  Globe,
} from "lucide-react";

interface AnalyticsData {
  kpis: {
    totalUsers: number;
    suspendedUsers: number;
    verifiedUsers: number;
    onlineUsers?: number;
    totalZoops: number;
    totalCards: number;
    pendingApprovals: number;
    totalLikes: number;
    totalRezoops: number;
    totalViews: number;
  };
  onlineByCountry?: { location: string; count: number }[];
  onlineUsersList?: {
    id: string;
    username: string;
    displayName: string;
    location: string;
    lastActiveAt: string | null;
  }[];
  recentActivity?: {
    id: string;
    eventType: string;
    location: string;
    ipAddress: string;
    createdAt: string;
    username: string | null;
    displayName: string;
  }[];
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

  const { kpis, cardTypeBreakdown, onlineByCountry = [], onlineUsersList = [], recentActivity = [] } = data;
  const cards = [
    { label: "Online Now", value: kpis.onlineUsers ?? 0, sub: "Active in last 3 mins", icon: Activity },
    { label: "Total Accounts", value: kpis.totalUsers, sub: `${kpis.suspendedUsers} suspended`, icon: Users },
    { label: "Verified Accounts", value: kpis.verifiedUsers, sub: "Earned trust", icon: ShieldCheck },
    { label: "Total Zoop", value: kpis.totalZoops, sub: `${kpis.totalCards} rail cards`, icon: MessageSquare },
    { label: "Total Likes & Re-zoop", value: kpis.totalLikes + kpis.totalRezoops, sub: `${kpis.totalRezoops} re-zoop`, icon: Heart },
    { label: "Total Views", value: kpis.totalViews, sub: `${kpis.pendingApprovals} pending approvals`, icon: Eye },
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

      {/* Online Now & Country Location + Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <Globe className="w-4 h-4 text-accent" />
                Online Users &amp; Country Location
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Currently active accounts and where they are connecting from.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              {onlineUsersList.length} online
            </span>
          </div>

          {onlineByCountry.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {onlineByCountry.map((row) => (
                <span
                  key={row.location}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary"
                >
                  {row.location} · <strong>{row.count}</strong>
                </span>
              ))}
            </div>
          )}

          {onlineUsersList.length === 0 ? (
            <p className="text-xs text-muted">No users online in the last 3 minutes.</p>
          ) : (
            <div className="divide-y divide-border max-h-56 overflow-y-auto">
              {onlineUsersList.map((u) => (
                <div key={u.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="font-semibold text-text-primary truncate">{u.displayName}</span>
                    <span className="text-muted truncate">@{u.username}</span>
                  </div>
                  <span className="text-muted shrink-0">{u.location}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent" />
              Live User Activity
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Latest sign-ins, posts, and security events with location.
            </p>
          </div>

          {recentActivity.length === 0 ? (
            <p className="text-xs text-muted">No recent activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-border max-h-64 overflow-y-auto">
              {recentActivity.map((ev) => (
                <div key={ev.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-text-primary truncate">
                      <span className="font-semibold">{ev.displayName}</span>{" "}
                      {ev.username && <span className="text-muted">@{ev.username}</span>}{" "}
                      <span className="px-1.5 py-0.5 rounded bg-subtle border border-border text-[10px] font-medium">
                        {ev.eventType}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted truncate">
                      {ev.location} · {ev.ipAddress}
                    </p>
                  </div>
                  <span className="text-[11px] text-muted shrink-0">
                    {new Date(ev.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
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
          <p className="text-xs text-muted">No zoop recorded yet.</p>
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
