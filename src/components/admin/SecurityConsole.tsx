"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Globe,
  ShieldAlert,
  Ban,
  LogOut,
  Cpu,
  RefreshCw,
  Loader2,
  Check,
  Unlock,
} from "lucide-react";

type SecurityTab = "live" | "risk" | "ai" | "blocked";

interface SecurityEventRow {
  id: string;
  email: string | null;
  eventType: string;
  ipAddress: string;
  country: string | null;
  city: string | null;
  device: string | null;
  riskScore: number;
  aiSummary: string | null;
  aiSignals: string[];
  createdAt: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    status: string;
    riskScore: number;
  } | null;
}

interface RiskUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  status: string;
  strikeCount: number;
  riskScore: number;
  lastLoginIp: string | null;
  lastLoginLocation: string | null;
  lastActiveAt: string | null;
  sessionVersion: number;
}

interface BlockedIpRow {
  id: string;
  ipAddress: string;
  reason: string | null;
  createdAt: string;
}

interface AiScanResult {
  riskScore: number;
  categories: string[];
  signals: string[];
  summary: string;
}

function RiskBadge({ score }: { score: number }) {
  const cls =
    score >= 60
      ? "bg-badge-closed-bg text-badge-closed-text"
      : score >= 30
      ? "bg-badge-circle-bg text-badge-circle-text"
      : "bg-badge-open-bg text-badge-open-text";
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>
      Risk {score}/100
    </span>
  );
}

export default function SecurityConsole() {
  const [activeTab, setActiveTab] = useState<SecurityTab>("live");
  const [events, setEvents] = useState<SecurityEventRow[]>([]);
  const [riskUsers, setRiskUsers] = useState<RiskUserRow[]>([]);
  const [blockedIps, setBlockedIps] = useState<BlockedIpRow[]>([]);
  const [eventFilter, setEventFilter] = useState("ALL");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual IP block input
  const [manualIp, setManualIp] = useState("");
  const [manualReason, setManualReason] = useState("");

  // Local AI Capture Lab state
  const [scanText, setScanText] = useState("");
  const [scanResult, setScanResult] = useState<AiScanResult | null>(null);
  const [scanning, setScanning] = useState(false);

  async function refreshNow(filter = eventFilter) {
    try {
      const url =
        filter === "ALL"
          ? "/api/admin/security"
          : `/api/admin/security?eventType=${encodeURIComponent(filter)}`;
      const res = await fetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error ?? "Failed to load security telemetry");
      }
      const data = await res.json();
      setEvents(data.events ?? []);
      setRiskUsers(data.riskUsers ?? []);
      setBlockedIps(data.blockedIps ?? []);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const url =
      eventFilter === "ALL"
        ? "/api/admin/security"
        : `/api/admin/security?eventType=${encodeURIComponent(eventFilter)}`;

    function load() {
      fetch(url)
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => null);
            throw new Error(err?.error ?? "Failed to load security telemetry");
          }
          return res.json();
        })
        .then((data) => {
          if (cancelled) return;
          setEvents(data.events ?? []);
          setRiskUsers(data.riskUsers ?? []);
          setBlockedIps(data.blockedIps ?? []);
          setError(null);
        })
        .catch((err: Error) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    load();
    if (!autoRefresh) return () => { cancelled = true; };

    const id = setInterval(load, 10_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [eventFilter, autoRefresh]);

  function flashNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  }

  async function blockIp(ipAddress: string, reason?: string) {
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "BLOCK_IP", ipAddress, reason }),
    });
    if (res.ok) {
      flashNotice(`Blocked IP ${ipAddress}`);
      await refreshNow();
    }
  }

  async function unblockIp(ipAddress: string) {
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UNBLOCK_IP", ipAddress }),
    });
    if (res.ok) {
      flashNotice(`Unblocked IP ${ipAddress}`);
      await refreshNow();
    }
  }

  async function forceSignOut(userId: string, username: string) {
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "FORCE_SIGNOUT", userId }),
    });
    if (res.ok) {
      flashNotice(`Forced sign-out for @${username}`);
      await refreshNow();
    }
  }

  async function runLocalAiScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanText.trim() || scanning) return;
    setScanning(true);
    try {
      const res = await fetch("/api/admin/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "AI_SCAN_TEXT", text: scanText }),
      });
      if (res.ok) {
        const data = await res.json();
        setScanResult(data.result);
      }
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Security, IP Tracking &amp; Local AI Capture
          </h1>
          <p className="text-sm text-muted mt-1">
            Live activity telemetry, login locations, behavioral risk patterns, and self-contained AI capture.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              autoRefresh
                ? "bg-badge-open-bg text-badge-open-text border-transparent"
                : "bg-card border-border text-muted"
            }`}
          >
            {autoRefresh ? "Live (10s)" : "Paused"}
          </button>
          <button
            type="button"
            onClick={() => refreshNow()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {[
          { id: "live", label: "Live Activity & IPs", icon: Activity },
          { id: "risk", label: "User Pattern & Risk", icon: ShieldAlert },
          { id: "ai", label: "Local AI Capture Lab", icon: Cpu },
          { id: "blocked", label: `Blocked IPs (${blockedIps.length})`, icon: Ban },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as SecurityTab)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? "bg-cta-dark text-cta-dark-text"
                : "bg-card border border-border text-muted hover:text-text-primary"
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-badge-open-bg text-badge-open-text text-xs font-medium inline-flex items-center gap-1.5">
          <Check className="w-4 h-4" />
          {notice}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      {/* LIVE ACTIVITY TAB */}
      {activeTab === "live" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              "ALL",
              "LOGIN_SUCCESS",
              "LOGIN_FAILED",
              "OTP_REQUESTED",
              "ZOOP_POSTED",
              "AI_RISK_CAPTURED",
            ].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setEventFilter(type)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  eventFilter === type
                    ? "bg-accent-tint text-accent font-semibold"
                    : "bg-card border border-border text-muted hover:text-text-primary"
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 flex items-center gap-2 text-sm text-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading live activity...
              </div>
            ) : events.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">
                No security events recorded yet. Sign-ins, OTPs, and posts will stream here live.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-subtle border border-border text-text-primary">
                          {ev.eventType}
                        </span>
                        <RiskBadge score={ev.riskScore} />
                        <span className="text-xs font-bold text-text-primary">
                          {ev.user ? `@${ev.user.username}` : ev.email || "Anonymous"}
                        </span>
                      </div>
                      <p className="text-xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3 h-3 text-accent" />
                          {ev.city}, {ev.country} · <strong className="text-text-primary">{ev.ipAddress}</strong>
                        </span>
                        <span>{ev.device}</span>
                      </p>
                      {ev.aiSummary && (
                        <p className="text-xs text-text-secondary bg-subtle border border-border rounded-lg px-2.5 py-1.5 mt-1">
                          {ev.aiSummary}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <time className="text-[11px] text-muted">
                        {new Date(ev.createdAt).toUTCString()}
                      </time>
                      <div className="flex items-center gap-1.5">
                        {ev.ipAddress && ev.ipAddress !== "127.0.0.1" && ev.ipAddress !== "::1" && (
                          <button
                            type="button"
                            onClick={() => blockIp(ev.ipAddress, `Flagged on ${ev.eventType}`)}
                            className="px-2.5 py-1 rounded-full bg-badge-closed-bg text-badge-closed-text text-[11px] font-semibold cursor-pointer"
                          >
                            Block IP
                          </button>
                        )}
                        {ev.user && (
                          <button
                            type="button"
                            onClick={() => forceSignOut(ev.user!.id, ev.user!.username)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-subtle border border-border text-[11px] font-medium text-text-primary hover:border-accent cursor-pointer"
                          >
                            <LogOut className="w-3 h-3" />
                            Force Sign-Out
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* RISK & PATTERN TAB */}
      {activeTab === "risk" && (
        <div className="bg-card border border-border rounded-2xl divide-y divide-border">
          {riskUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">No user accounts tracked yet.</div>
          ) : (
            riskUsers.map((u) => (
              <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-text-primary">{u.displayName}</span>
                    <span className="text-xs text-muted">@{u.username}</span>
                    <RiskBadge score={u.riskScore} />
                    <span className="text-[11px] text-muted">{u.strikeCount} strikes</span>
                  </div>
                  <p className="text-xs text-muted">
                    Last IP: <strong className="text-text-primary">{u.lastLoginIp || "—"}</strong> ·
                    Location:{" "}
                    <strong className="text-text-primary">{u.lastLoginLocation || "—"}</strong> ·
                    Session v{u.sessionVersion}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => forceSignOut(u.id, u.username)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-accent cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Force Sign-Out
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* LOCAL AI CAPTURE LAB TAB */}
      {activeTab === "ai" && (
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-text-primary">
              Self-Contained Local AI &amp; Intent Capture
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Runs 100% internally on your server with zero external LLM APIs. Test any text to inspect its risk score and captured signals.
            </p>
          </div>

          <form onSubmit={runLocalAiScan} className="space-y-3">
            <textarea
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              placeholder="Paste any zoop, reply, or suspicious message to analyze..."
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary resize-none focus:outline-none focus:bg-card focus:border-accent"
            />
            <button
              type="submit"
              disabled={scanning || !scanText.trim()}
              className="px-4 py-2 rounded-full bg-cta-dark hover:bg-cta-dark-hover disabled:opacity-50 text-cta-dark-text text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5" />
              {scanning ? "Analyzing..." : "Run Local AI Capture"}
            </button>
          </form>

          {scanResult && (
            <div className="p-4 rounded-xl bg-subtle border border-border space-y-2">
              <div className="flex items-center gap-2">
                <RiskBadge score={scanResult.riskScore} />
                {scanResult.categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-tint text-accent"
                  >
                    {cat}
                  </span>
                ))}
              </div>
              <p className="text-xs font-medium text-text-primary">{scanResult.summary}</p>
              {scanResult.signals.length > 0 && (
                <ul className="list-disc pl-5 text-xs text-muted space-y-0.5">
                  {scanResult.signals.map((sig) => (
                    <li key={sig}>{sig}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* BLOCKED IPS TAB */}
      {activeTab === "blocked" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualIp.trim()) return;
              void blockIp(manualIp.trim(), manualReason.trim() || "Manual admin block");
              setManualIp("");
              setManualReason("");
            }}
            className="bg-card border border-border rounded-2xl p-4 flex flex-wrap gap-3 items-center"
          >
            <input
              type="text"
              value={manualIp}
              onChange={(e) => setManualIp(e.target.value)}
              placeholder="IP address (e.g. 203.0.113.42)"
              required
              className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
            />
            <input
              type="text"
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Reason (optional)"
              className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold cursor-pointer"
            >
              Block IP
            </button>
          </form>

          <div className="bg-card border border-border rounded-2xl divide-y divide-border">
            {blockedIps.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">No IPs are currently blocked.</div>
            ) : (
              blockedIps.map((b) => (
                <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-text-primary">{b.ipAddress}</p>
                    <p className="text-xs text-muted">{b.reason || "Blocked by administrator"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => unblockIp(b.ipAddress)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
