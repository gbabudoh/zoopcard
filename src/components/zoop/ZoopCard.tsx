"use client";

import { startTransition, useEffect, useState } from "react";
import { Heart, MessageSquare, Repeat2, Share, Bookmark, Lock, Users, Globe, MoreHorizontal } from "lucide-react";
import type { ZoopData } from "@/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// UTC-based and locale-free, so the prerendered shell and the hydrated
// client always produce the same string. Used as the first-paint label.
function absoluteLabel(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

function timeAgo(date: Date, nowMs: number): string {
  const seconds = Math.floor((nowMs - date.getTime()) / 1000);
  if (seconds < 60) return `${Math.max(seconds, 0)}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return absoluteLabel(date);
}

/**
 * "now" cannot be read during render: Client Components are server-rendered
 * into the static shell, so Next.js (Cache Components) rejects an unstable
 * value there. Render a deterministic absolute date first, then switch to the
 * relative label after mount and refresh it every minute.
 */
function RelativeTime({ dateStr }: { dateStr: string }) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  const date = new Date(dateStr);

  useEffect(() => {
    startTransition(() => setNowMs(Date.now()));
    const id = setInterval(() => {
      startTransition(() => setNowMs(Date.now()));
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <time dateTime={dateStr} title={date.toUTCString()}>
      {nowMs === null ? absoluteLabel(date) : timeAgo(date, nowMs)}
    </time>
  );
}

function CardTypeBadge({ type }: { type: string }) {
  const config: Record<string, { icon: typeof Globe; label: string; color: string }> = {
    OPEN: { icon: Globe, label: "Open", color: "text-badge-open-text bg-badge-open-bg" },
    CLOSED: { icon: Lock, label: "Closed", color: "text-badge-closed-text bg-badge-closed-bg" },
    CIRCLE: { icon: Users, label: "Circle", color: "text-badge-circle-text bg-badge-circle-bg" },
    DIRECT: { icon: Lock, label: "Direct", color: "text-badge-direct-text bg-badge-direct-bg" },
  };
  const { icon: Icon, label, color } = config[type] || config.OPEN;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${color}`}>
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function ZoopCard({ zoop }: { zoop: ZoopData }) {
  return (
    <article className="bg-card border border-border rounded-2xl p-4 hover:border-text-muted/50 transition-colors group">
      {/* Re-zoop indicator */}
      {zoop.isRezoop && zoop.original && (
        <div className="flex items-center gap-2 text-xs text-muted mb-2 pl-12">
          <Repeat2 className="w-3.5 h-3.5" />
          <span>{zoop.author.displayName} re-zooped</span>
        </div>
      )}

      <div className="flex gap-3">
        {/* Avatar */}
        <div className="flex-shrink-0">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center text-text-primary font-bold text-sm cursor-pointer hover:opacity-90 transition-opacity">
            {zoop.author.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={zoop.author.avatar} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              zoop.author.displayName.charAt(0).toUpperCase()
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-sm truncate hover:underline cursor-pointer">
                {zoop.author.displayName}
              </span>
              {zoop.author.verified && (
                <svg className="w-4 h-4 text-accent flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              <span className="text-muted text-sm truncate">@{zoop.author.username}</span>
              <span className="text-muted text-sm">·</span>
              <span className="text-muted text-sm flex-shrink-0">
                <RelativeTime dateStr={zoop.createdAt} />
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CardTypeBadge type={zoop.cardType} />
              <button className="text-muted hover:text-foreground p-1 rounded-lg hover:bg-subtle opacity-0 group-hover:opacity-100 transition-all">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <p className="text-[15px] leading-relaxed mb-3 whitespace-pre-wrap">{zoop.content}</p>

          {/* Media */}
          {zoop.media.length > 0 && (
            <div className={`grid gap-1 rounded-xl overflow-hidden mb-3 ${
              zoop.media.length === 1 ? "grid-cols-1" : "grid-cols-2"
            }`}>
              {zoop.media.map((key, i) => {
                // mediaUrls is derived server-side; fall back to the gradient
                // placeholder when it is absent (demo data, or a pending item).
                const url = zoop.mediaUrls?.[i];
                if (!url) {
                  return (
                    <div
                      key={key}
                      className="aspect-video bg-subtle border border-border rounded-lg"
                    />
                  );
                }
                return key.startsWith("video/") ? (
                  <video
                    key={key}
                    src={url}
                    controls
                    preload="metadata"
                    playsInline
                    className="w-full aspect-video rounded-lg bg-black object-contain"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={key}
                    src={url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-video rounded-lg object-cover bg-subtle"
                  />
                );
              })}
            </div>
          )}

          {/* Card-rail teaser */}
          {zoop.cardCount > 0 && (
            <div className="mb-3 py-2 px-3 bg-subtle rounded-xl border border-border cursor-pointer hover:border-text-muted/50 transition-colors">
              <p className="text-xs font-medium text-text-primary">
                📋 {zoop.cardCount} {zoop.cardCount === 1 ? "card" : "cards"} in the rail — tap to view
              </p>
            </div>
          )}

          {/* Action bar */}
          <div className="flex items-center justify-between max-w-md -ml-2">
            <button className="flex items-center gap-1.5 text-muted hover:text-accent p-2 rounded-lg hover:bg-accent-tint transition-colors group/btn">
              <MessageSquare className="w-4 h-4" />
              <span className="text-xs">{formatCount(zoop.cardCount)}</span>
            </button>
            <button className="flex items-center gap-1.5 text-muted hover:text-badge-open-text p-2 rounded-lg hover:bg-badge-open-bg transition-colors">
              <Repeat2 className="w-4 h-4" />
              <span className="text-xs">{formatCount(zoop.rezoopCount)}</span>
            </button>
            <button className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors ${
              zoop.liked
                ? "text-accent"
                : "text-muted hover:text-accent hover:bg-accent-tint"
            }`}>
              <Heart className={`w-4 h-4 ${zoop.liked ? "fill-current" : ""}`} />
              <span className="text-xs">{formatCount(zoop.likeCount)}</span>
            </button>
            <button className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors ${
              zoop.bookmarked
                ? "text-accent"
                : "text-muted hover:text-accent hover:bg-accent-tint"
            }`}>
              <Bookmark className={`w-4 h-4 ${zoop.bookmarked ? "fill-current" : ""}`} />
            </button>
            <button className="text-muted hover:text-accent p-2 rounded-lg hover:bg-accent-tint transition-colors">
              <Share className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
