"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Megaphone } from "lucide-react";

interface ServedAd {
  id: string;
  kind: "ADSLOT" | "ADRAIL";
  title: string;
  body: string;
  mediaUrl: string | null;
  destinationUrl: string;
  ctaLabel: string;
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url) || url.includes("/video/");
}

export default function SponsoredAdCard({
  kind,
  cardType,
  creatorId,
  zoopId,
  compact = false,
}: {
  kind: "ADSLOT" | "ADRAIL";
  cardType?: "OPEN" | "CLOSED" | "DIRECT" | "CIRCLE";
  creatorId?: string;
  zoopId?: string;
  compact?: boolean;
}) {
  const [ad, setAd] = useState<ServedAd | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (cardType === "DIRECT") return;
    let cancelled = false;
    const params = new URLSearchParams({ kind, limit: "1" });
    if (cardType) params.set("cardType", cardType);
    if (creatorId) params.set("creatorId", creatorId);
    if (zoopId) params.set("zoopId", zoopId);

    fetch(`/api/ads/serve?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.ads?.[0]) {
          setAd(data.ads[0]);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [kind, cardType, creatorId, zoopId]);

  useEffect(() => {
    if (!ad || trackedRef.current || !cardRef.current) return;
    const el = cardRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !trackedRef.current) {
          trackedRef.current = true;
          fetch("/api/ads/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ campaignId: ad.id, type: "IMPRESSION" }),
            keepalive: true,
          }).catch(() => {});
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ad]);

  if (!ad) return null;

  function handleClick() {
    if (!ad) return;
    fetch("/api/ads/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId: ad.id, type: "CLICK" }),
      keepalive: true,
    }).catch(() => {});
  }

  return (
    <div
      ref={cardRef}
      className={`rounded-2xl border border-accent/25 bg-accent-tint/30 ${
        compact ? "p-3 space-y-2" : "p-4 space-y-3"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-accent">
          <Megaphone className="w-3 h-3" />
          Sponsored · {ad.kind === "ADRAIL" ? "AdRAIL" : "AdSLOT"}
        </span>
      </div>

      <div>
        <p className={`font-bold text-text-primary ${compact ? "text-xs" : "text-sm"}`}>
          {ad.title}
        </p>
        <p className={`text-text-secondary mt-1 ${compact ? "text-xs" : "text-sm"}`}>
          {ad.body}
        </p>
      </div>

      {ad.mediaUrl && (
        <div className="rounded-xl overflow-hidden border border-border bg-subtle">
          {isVideoUrl(ad.mediaUrl) ? (
            <video
              src={ad.mediaUrl}
              controls
              playsInline
              muted
              className="w-full max-h-64 object-cover bg-black"
            />
          ) : (
            <img
              src={ad.mediaUrl}
              alt={ad.title}
              width={640}
              height={360}
              className="w-full max-h-64 object-cover"
            />
          )}
        </div>
      )}

      <a
        href={ad.destinationUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-95 transition"
      >
        {ad.ctaLabel}
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}
