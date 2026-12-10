"use client";

import { useEffect, useState } from "react";
import {
  Trash2,
  Loader2,
  ShieldAlert,
  Flag,
  Check,
  AlertTriangle,
  Ban,
  BookOpen,
} from "lucide-react";
import {
  ENFORCEMENT_LADDER,
  PERMISSIBLE_PRINCIPLES,
  VIOLATION_RULES,
} from "@/lib/safety";

type ModerationTab = "reports" | "zoops" | "policies";

interface ViolationReportRow {
  id: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "ACTIONED" | "DISMISSED";
  details: string | null;
  resolution: string | null;
  createdAt: string;
  reporter: { id: string; username: string; displayName: string };
  targetUser: {
    id: string;
    username: string;
    displayName: string;
    status: string;
    strikeCount: number;
  };
  zoop: { id: string; content: string; cardType: string } | null;
}

interface ModerationZoop {
  id: string;
  content: string;
  cardType: string;
  cardCount: number;
  likeCount: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    verified: boolean;
  };
}

export default function ModerationQueue() {
  const [activeTab, setActiveTab] = useState<ModerationTab>("reports");
  const [reports, setReports] = useState<ViolationReportRow[]>([]);
  const [zoops, setZoops] = useState<ModerationZoop[]>([]);
  const [cardType, setCardType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (activeTab === "policies") return;

    if (activeTab === "reports") {
      fetch("/api/admin/reports")
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => null);
            throw new Error(err?.error ?? "Failed to load violation reports");
          }
          return res.json();
        })
        .then((data) => {
          if (!cancelled) {
            setReports(data.reports ?? []);
            setError(null);
          }
        })
        .catch((err: Error) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      const url =
        cardType === "ALL"
          ? "/api/admin/moderation"
          : `/api/admin/moderation?cardType=${encodeURIComponent(cardType)}`;

      fetch(url)
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => null);
            throw new Error(err?.error ?? "Failed to load moderation queue");
          }
          return res.json();
        })
        .then((data) => {
          if (!cancelled) {
            setZoops(data.zoops ?? []);
            setError(null);
          }
        })
        .catch((err: Error) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [activeTab, cardType]);

  async function handleReportAction(
    reportId: string,
    action: "DISMISS" | "REMOVE_CONTENT" | "WARN_STRIKE" | "SUSPEND_USER"
  ) {
    setError(null);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, action }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Action failed");
        return;
      }
      const { report } = await res.json();
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: report.status,
                resolution: report.resolution,
              }
            : r
        )
      );
    } catch {
      setError("Network error processing report");
    }
  }

  async function handleRemoveZoop(zoopId: string) {
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoopId, reason: "Policy violation" }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Failed to remove zoop");
        return;
      }
      setZoops((prev) => prev.filter((z) => z.id !== zoopId));
    } catch {
      setError("Network error removing zoop");
    }
  }

  const openReportsCount = reports.filter((r) => r.status === "OPEN").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Safety, Violations &amp; Moderation
        </h1>
        <p className="text-sm text-muted mt-1">
          Enforce platform policies against threats, racism, abuse, bullying, harassment, and foul language.
        </p>
      </div>

      {/* Console Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("reports")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "reports"
              ? "bg-cta-dark text-cta-dark-text"
              : "bg-card border border-border text-muted hover:text-text-primary"
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          Violation Reports
          {openReportsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-accent text-white">
              {openReportsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("zoops")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "zoops"
              ? "bg-cta-dark text-cta-dark-text"
              : "bg-card border border-border text-muted hover:text-text-primary"
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          All Zoop
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("policies")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "policies"
              ? "bg-cta-dark text-cta-dark-text"
              : "bg-card border border-border text-muted hover:text-text-primary"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Policy &amp; Violation Rules
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      {/* VIOLATION REPORTS TAB */}
      {activeTab === "reports" && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 flex items-center gap-2 text-sm text-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading violation reports...
            </div>
          ) : reports.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Flag className="w-6 h-6 text-muted mx-auto" />
              <p className="text-sm text-muted">No violation reports submitted yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {reports.map((r) => (
                <div key={r.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-badge-closed-bg text-badge-closed-text">
                        {r.category.replace(/_/g, " ")}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-subtle border border-border text-text-primary">
                        {r.severity}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.status === "OPEN"
                            ? "bg-badge-circle-bg text-badge-circle-text"
                            : r.status === "ACTIONED"
                            ? "bg-badge-open-bg text-badge-open-text"
                            : "bg-subtle text-muted"
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="text-xs text-muted">
                        Target: <strong className="text-text-primary">@{r.targetUser.username}</strong> ({r.targetUser.strikeCount} strikes)
                      </span>
                    </div>
                    <span className="text-[11px] text-muted">
                      Reported by @{r.reporter.username}
                    </span>
                  </div>

                  {r.zoop && (
                    <p className="text-xs text-text-primary bg-subtle border border-border rounded-xl p-3 leading-relaxed">
                      {r.zoop.content}
                    </p>
                  )}

                  {r.details && (
                    <p className="text-xs text-muted">
                      <strong className="text-text-primary">Reporter note:</strong> {r.details}
                    </p>
                  )}

                  {r.status === "OPEN" ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleReportAction(r.id, "DISMISS")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(r.id, "REMOVE_CONTENT")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-accent hover:text-accent cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove Content
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(r.id, "WARN_STRIKE")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-badge-circle-bg text-badge-circle-text text-xs font-semibold cursor-pointer"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Warn + Strike
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(r.id, "SUSPEND_USER")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        Suspend User
                      </button>
                    </div>
                  ) : (
                    r.resolution && (
                      <p className="text-xs font-medium text-badge-open-text">{r.resolution}</p>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ALL ZOOPS TAB */}
      {activeTab === "zoops" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {["ALL", "OPEN", "CLOSED", "CIRCLE", "DIRECT"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setCardType(type)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  cardType === type
                    ? "bg-cta-dark text-cta-dark-text"
                    : "bg-card border border-border text-muted hover:text-text-primary"
                }`}
              >
                {type === "ALL" ? "All Card Types" : type}
              </button>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 flex items-center gap-2 text-sm text-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading content queue...
              </div>
            ) : zoops.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ShieldAlert className="w-6 h-6 text-muted mx-auto" />
                <p className="text-sm text-muted">No zoop in this queue.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {zoops.map((z) => (
                  <div key={z.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-text-primary">{z.author.displayName}</span>
                        <span className="text-muted">@{z.author.username}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-subtle border border-border text-text-primary">
                          {z.cardType}
                        </span>
                      </div>
                      <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">
                        {z.content}
                      </p>
                      <p className="text-[11px] text-muted">
                        {z.likeCount} likes · {z.cardCount} rail cards
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveZoop(z.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-badge-closed-bg text-badge-closed-text text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* POLICY & VIOLATION RULES TAB */}
      {activeTab === "policies" && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            {PERMISSIBLE_PRINCIPLES.map((p) => (
              <div key={p.title} className="bg-card border border-border rounded-2xl p-4 space-y-1">
                <p className="text-xs font-bold text-badge-open-text uppercase tracking-wider">
                  Permissible Principle
                </p>
                <h3 className="text-sm font-bold text-text-primary">{p.title}</h3>
                <p className="text-xs text-muted leading-relaxed">{p.description}</p>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl divide-y divide-border">
            {VIOLATION_RULES.map((rule) => (
              <div key={rule.category} className="p-4 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-text-primary">{rule.label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-badge-closed-bg text-badge-closed-text">
                    {rule.defaultSeverity}
                  </span>
                </div>
                <p className="text-xs text-text-secondary">
                  <strong className="text-text-primary">Prohibited:</strong> {rule.prohibited}
                </p>
                <p className="text-xs text-muted">
                  <strong className="text-text-primary">Permissible:</strong> {rule.permissible}
                </p>
                <p className="text-xs text-accent font-medium">Enforcement: {rule.enforcement}</p>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-bold text-text-primary">Escalation Ladder</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              {ENFORCEMENT_LADDER.map((step) => (
                <div key={step.step} className="p-3 rounded-xl bg-subtle border border-border">
                  <p className="text-xs font-bold text-text-primary">{step.step}</p>
                  <p className="text-[11px] text-muted mt-1 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
