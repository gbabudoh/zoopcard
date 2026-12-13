"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Clock,
  EyeOff,
  Globe,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Users,
} from "lucide-react";

interface OnlineUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  verified: boolean;
  status: string;
  showOnlineStatus: boolean;
  location: string;
  ipAddress: string;
  lastActiveAt: string | null;
  zoopsCount: number;
  followersCount: number;
}

interface ActivityEventRow {
  id: string;
  eventType: string;
  location: string;
  ipAddress: string;
  device: string;
  createdAt: string;
  username: string | null;
  displayName: string;
}

interface LivePayload {
  serverTime: string;
  onlineCount: number;
  recentActiveCount: number;
  onlineByCountry: { location: string; count: number }[];
  onlineUsers: OnlineUserRow[];
  recentActivity: ActivityEventRow[];
}

export default function LivePresenceConsole() {
  const [data, setData] = useState<LivePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [livePolling, setLivePolling] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<string>("ALL");
  const [refreshing, setRefreshing] = useState(false);

  const loadLive = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/live");
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error ?? "Unable to load live presence");
        return;
      }
      setError(null);
      setData(json);
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/live")
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setError(json?.error ?? "Unable to load live presence");
          return;
        }
        setError(null);
        setData(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!livePolling) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void loadLive();
    }, 5000);
    return () => clearInterval(id);
  }, [livePolling, loadLive]);

  const filteredOnlineUsers = useMemo(() => {
    if (!data) return [];
    if (selectedCountry === "ALL") return data.onlineUsers;
    return data.onlineUsers.filter((u) => u.location === selectedCountry);
  }, [data, selectedCountry]);

  const filteredActivity = useMemo(() => {
    if (!data) return [];
    if (selectedCountry === "ALL") return data.recentActivity;
    return data.recentActivity.filter((ev) => ev.location === selectedCountry);
  }, [data, selectedCountry]);

  if (error && !data) {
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
        Loading live presence &amp; activity...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Presence &amp; Activity
          </h1>
          <p className="text-sm text-muted mt-1">
            Monitor users online right now, their country location, and real-time platform activity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLivePolling((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              livePolling
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : "bg-card text-muted border-border hover:text-text-primary"
            }`}
          >
            {livePolling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {livePolling ? "Live (5s)" : "Paused"}
          </button>
          <button
            type="button"
            onClick={() => void loadLive(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-card border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
            <span>Online Now</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-text-primary">{data.onlineCount}</p>
          <p className="text-xs text-muted">Active within 3 minutes</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
            <span>Countries / Regions</span>
            <Globe className="w-4 h-4 text-accent" />
          </div>
          <p className="text-3xl font-bold text-text-primary">{data.onlineByCountry.length}</p>
          <p className="text-xs text-muted">Distinct online locations</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
            <span>Active (24h)</span>
            <Users className="w-4 h-4 text-accent" />
          </div>
          <p className="text-3xl font-bold text-text-primary">{data.recentActiveCount}</p>
          <p className="text-xs text-muted">Users seen in last 24 hours</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
            <span>Recent Events</span>
            <Clock className="w-4 h-4 text-accent" />
          </div>
          <p className="text-3xl font-bold text-text-primary">{data.recentActivity.length}</p>
          <p className="text-xs text-muted">
            Updated {new Date(data.serverTime).toLocaleTimeString()}
          </p>
        </div>
      </div>

      {/* Country Filter Bar */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
            <Globe className="w-4 h-4 text-accent" />
            Filter by Country / Location
          </h2>
          {selectedCountry !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedCountry("ALL")}
              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              Show all locations
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCountry("ALL")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              selectedCountry === "ALL"
                ? "bg-cta-dark text-cta-dark-text"
                : "bg-subtle border border-border text-text-primary hover:border-text-muted/50"
            }`}
          >
            All ({data.onlineCount})
          </button>
          {data.onlineByCountry.map((c) => (
            <button
              key={c.location}
              type="button"
              onClick={() => setSelectedCountry(c.location)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                selectedCountry === c.location
                  ? "bg-cta-dark text-cta-dark-text"
                  : "bg-subtle border border-border text-text-primary hover:border-text-muted/50"
              }`}
            >
              {c.location} ({c.count})
            </button>
          ))}
        </div>
      </div>

      {/* Online Users & Live Activity Split */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Online Users */}
        <section className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-bold text-text-primary">
              Online Users ({filteredOnlineUsers.length})
            </h2>
            <Link href="/admin/users" className="text-xs font-semibold text-accent hover:underline">
              Manage Accounts
            </Link>
          </div>
          {filteredOnlineUsers.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted">
              No users currently online in this region.
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[460px] overflow-y-auto">
              {filteredOnlineUsers.map((u) => (
                <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span className="text-sm font-bold text-text-primary truncate">
                        {u.displayName}
                      </span>
                      {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                      {!u.showOnlineStatus && (
                        <span
                          title="User hid online status publicly"
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-border text-muted"
                        >
                          <EyeOff className="w-2.5 h-2.5" />
                          Hidden publicly
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate mt-0.5">
                      @{u.username} · {u.zoopsCount} {u.zoopsCount === 1 ? "zoop" : "zoops"} · {u.followersCount} {u.followersCount === 1 ? "follower" : "followers"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-text-primary">{u.location}</p>
                    <p className="text-[11px] text-muted">{u.ipAddress}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Activity Stream */}
        <section className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-bold text-text-primary">
              Live Activity Stream ({filteredActivity.length})
            </h2>
            <Link href="/admin/security" className="text-xs font-semibold text-accent hover:underline">
              Security &amp; AI
            </Link>
          </div>
          {filteredActivity.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted">
              No recent activity recorded in this region.
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[460px] overflow-y-auto">
              {filteredActivity.map((ev) => (
                <div key={ev.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-text-primary truncate">
                        {ev.displayName}
                      </span>
                      {ev.username && (
                        <span className="text-xs text-muted truncate">@{ev.username}</span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-subtle border border-border text-text-primary">
                        {ev.eventType}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted truncate mt-0.5">
                      {ev.location} · {ev.ipAddress} · {ev.device}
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
        </section>
      </div>
    </div>
  );
}
