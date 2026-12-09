"use client";

import { useEffect, useState } from "react";
import { Loader2, ScrollText } from "lucide-react";

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: string | null;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    displayName: string;
    role: string;
  };
}

export default function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/audit")
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          throw new Error(err?.error ?? "Failed to load audit logs");
        }
        return res.json();
      })
      .then((data) => setLogs(data.logs ?? []))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Audit Logs</h1>
        <p className="text-sm text-muted mt-1">
          Immutable ledger of administrative actions, permission changes, and moderation events.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading audit trail...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ScrollText className="w-6 h-6 text-muted mx-auto" />
            <p className="text-sm text-muted">No administrative actions recorded yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((entry) => (
              <div key={entry.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-tint text-accent">
                      {entry.action}
                    </span>
                    <span className="text-xs font-semibold text-text-primary">
                      {entry.actor.displayName} (@{entry.actor.username})
                    </span>
                    <span className="text-[11px] text-muted">{entry.actor.role}</span>
                  </div>
                  {entry.details && (
                    <p className="text-xs text-text-secondary leading-relaxed">{entry.details}</p>
                  )}
                </div>
                <time className="text-[11px] text-muted shrink-0">
                  {new Date(entry.createdAt).toUTCString()}
                </time>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
