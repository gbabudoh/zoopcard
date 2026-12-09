"use client";

import { useEffect, useState } from "react";
import { Trash2, Loader2, ShieldAlert } from "lucide-react";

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
  const [zoops, setZoops] = useState<ModerationZoop[]>([]);
  const [cardType, setCardType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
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

    return () => {
      cancelled = true;
    };
  }, [cardType]);

  async function handleRemove(zoopId: string) {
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Content Moderation
        </h1>
        <p className="text-sm text-muted mt-1">
          Inspect live zoops across all card types and remove policy-violating posts.
        </p>
      </div>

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

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading content queue...
          </div>
        ) : zoops.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldAlert className="w-6 h-6 text-muted mx-auto" />
            <p className="text-sm text-muted">No zoops in this queue.</p>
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
                  onClick={() => handleRemove(z.id)}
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
  );
}
