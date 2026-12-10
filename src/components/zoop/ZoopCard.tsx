"use client";

import { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  MessageSquare,
  Repeat2,
  Share,
  Bookmark,
  Lock,
  Users,
  Globe,
  MoreHorizontal,
  Check,
  Send,
  Loader2,
  Flag,
  X,
} from "lucide-react";
import { VIOLATION_RULES, type ViolationCategoryKey } from "@/lib/safety";
import { extractVideoLinksFromText } from "@/lib/video-embed";
import VideoEmbedCard from "@/components/zoop/VideoEmbedCard";
import type { CardData, ZoopData } from "@/types";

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
  const [liked, setLiked] = useState(!!zoop.liked);
  const [likeCount, setLikeCount] = useState(zoop.likeCount);
  const [rezooped, setRezooped] = useState(false);
  const [rezoopCount, setRezoopCount] = useState(zoop.rezoopCount);
  const [bookmarked, setBookmarked] = useState(!!zoop.bookmarked);
  const [copied, setCopied] = useState(false);

  const [railOpen, setRailOpen] = useState(false);
  const [cards, setCards] = useState<CardData[]>([]);
  const [cardsLoaded, setCardsLoaded] = useState(false);
  const [loadingCards, setLoadingCards] = useState(false);
  const [cardCount, setCardCount] = useState(zoop.cardCount);
  const [replyText, setReplyText] = useState("");
  const [postingReply, setPostingReply] = useState(false);
  const [replyNotice, setReplyNotice] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ViolationCategoryKey>("HARASSMENT");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  async function toggleRail() {
    const nextOpen = !railOpen;
    setRailOpen(nextOpen);

    if (nextOpen && !cardsLoaded) {
      setLoadingCards(true);
      try {
        const res = await fetch(`/api/cards?zoopId=${encodeURIComponent(zoop.id)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.cards) && data.cards.length > 0) {
            setCards(data.cards);
          }
        }
      } catch {
        // Ignore network/DB errors in demo mode.
      } finally {
        setCardsLoaded(true);
        setLoadingCards(false);
      }
    }
  }

  async function handleToggleLike() {
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoopId: zoop.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setLiked(!!data.liked);
        if (typeof data.likeCount === "number") setLikeCount(data.likeCount);
      }
    } catch {
      // Keep optimistic state in demo/offline mode.
    }
  }

  async function handleToggleRezoop() {
    const nextRezooped = !rezooped;
    setRezooped(nextRezooped);
    setRezoopCount((c) => Math.max(0, c + (nextRezooped ? 1 : -1)));

    try {
      const res = await fetch("/api/rezoops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoopId: zoop.id, active: nextRezooped }),
      });
      if (res.ok) {
        const data = await res.json();
        setRezooped(!!data.rezooped);
        if (typeof data.rezoopCount === "number") setRezoopCount(data.rezoopCount);
      }
    } catch {
      // Keep optimistic state in demo/offline mode.
    }
  }

  async function handleToggleBookmark() {
    const nextBookmarked = !bookmarked;
    setBookmarked(nextBookmarked);

    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoopId: zoop.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookmarked(!!data.bookmarked);
      }
    } catch {
      // Keep optimistic state in demo/offline mode.
    }
  }

  async function handleShare() {
    const shareUrl =
      typeof window !== "undefined" ? `${window.location.origin}/?zoop=${zoop.id}` : "";
    const shareText = `${zoop.author.displayName} (@${zoop.author.username}): ${zoop.content}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "zoopcard", text: shareText, url: shareUrl });
        return;
      } catch {
        // Fall through to clipboard copy if share sheet was cancelled or unsupported.
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl || shareText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handlePostCard(e: React.FormEvent) {
    e.preventDefault();
    const content = replyText.trim();
    if (!content || postingReply) return;

    setPostingReply(true);
    setReplyNotice(null);

    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zoopId: zoop.id, content }),
      });

      if (res.status === 202) {
        const data = await res.json().catch(() => null);
        setReplyNotice({
          kind: "info",
          text: data?.message ?? "Request sent to the author for approval.",
        });
        setReplyText("");
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data?.card) {
          setCards((prev) => [...prev, data.card]);
          setCardCount((c) => c + 1);
          setReplyText("");
          return;
        }
      }

      if (res.status === 403) {
        const err = await res.json().catch(() => null);
        setReplyNotice({
          kind: "error",
          text: err?.error ?? "This card-rail requires approval.",
        });
        return;
      }

      // Optimistic local card fallback when running without an authenticated session / DB
      const localCard: CardData = {
        id: `local-${Date.now()}`,
        content,
        media: [],
        author: {
          id: "me",
          username: "zooper",
          displayName: "Zooper",
          avatar: null,
          bio: null,
          verified: true,
        },
        zoopId: zoop.id,
        parentId: null,
        likeCount: 0,
        createdAt: new Date().toISOString(),
      };
      setCards((prev) => [...prev, localCard]);
      setCardCount((c) => c + 1);
      setReplyText("");
    } catch {
      setReplyNotice({ kind: "error", text: "Could not post card right now." });
    } finally {
      setPostingReply(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (submittingReport) return;
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zoopId: zoop.id,
          targetUserId: zoop.author.id,
          category: reportCategory,
          details: reportDetails,
        }),
      });
      if (res.ok) {
        setReportSubmitted(true);
        setReportDetails("");
        setTimeout(() => {
          setReportOpen(false);
          setReportSubmitted(false);
        }, 1600);
      }
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <article className="bg-card border border-border rounded-2xl p-4 hover:border-text-muted/50 transition-colors group">
      {/* Re-zoop indicator */}
      {(zoop.isRezoop || rezooped) && (
        <div className="flex items-center gap-2 text-xs text-muted mb-2 pl-12">
          <Repeat2 className="w-3.5 h-3.5 text-badge-open-text" />
          <span>{rezooped ? "You re-zooped" : `${zoop.author.displayName} re-zooped`}</span>
        </div>
      )}

      <div className="flex gap-3">
        {/* Avatar */}
        <Link href={`/u/${zoop.author.username}`} className="flex-shrink-0">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border overflow-hidden flex items-center justify-center text-text-primary font-bold text-sm cursor-pointer hover:opacity-90 transition-opacity">
            {zoop.author.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={zoop.author.avatar} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              zoop.author.displayName.charAt(0).toUpperCase()
            )}
          </div>
        </Link>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link
                href={`/u/${zoop.author.username}`}
                className="font-bold text-sm truncate hover:underline cursor-pointer"
              >
                {zoop.author.displayName}
              </Link>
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
            <div className="flex items-center gap-2 relative">
              <CardTypeBadge type={zoop.cardType} />
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More options"
                className="text-muted hover:text-foreground p-1 rounded-lg hover:bg-subtle opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="absolute top-full right-0 mt-1 w-44 bg-card border border-border rounded-xl shadow-lg py-1 z-20">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setReportOpen(true);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-badge-closed-text hover:bg-subtle flex items-center gap-2 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report violation
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Body */}
          <p className="text-[15px] leading-relaxed mb-3 whitespace-pre-wrap">{zoop.content}</p>

          {/* Video Link Embeds */}
          {(() => {
            const embeds = extractVideoLinksFromText(zoop.content);
            if (embeds.length === 0) return null;
            return (
              <div className="space-y-2 mb-3">
                {embeds.map((embed) => (
                  <VideoEmbedCard key={embed.embedUrl} embed={embed} />
                ))}
              </div>
            );
          })()}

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
          {cardCount > 0 && (
            <button
              type="button"
              onClick={toggleRail}
              className="w-full text-left mb-3 py-2 px-3 bg-subtle rounded-xl border border-border cursor-pointer hover:border-text-muted/50 transition-colors"
            >
              <p className="text-xs font-medium text-text-primary">
                📋 {cardCount} {cardCount === 1 ? "card" : "cards"} in the rail —{" "}
                {railOpen ? "tap to hide" : "tap to view"}
              </p>
            </button>
          )}

          {/* Action bar */}
          <div className="flex items-center justify-between max-w-md -ml-2">
            <button
              type="button"
              onClick={toggleRail}
              aria-expanded={railOpen}
              aria-label="Open card-rail replies"
              className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                railOpen
                  ? "text-accent bg-accent-tint"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="text-xs">{formatCount(cardCount)}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleRezoop}
              aria-pressed={rezooped}
              aria-label="Re-zoop"
              className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                rezooped
                  ? "text-badge-open-text bg-badge-open-bg"
                  : "text-muted hover:text-badge-open-text hover:bg-badge-open-bg"
              }`}
            >
              <Repeat2 className="w-4 h-4" />
              <span className="text-xs">{formatCount(rezoopCount)}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleLike}
              aria-pressed={liked}
              aria-label="Like"
              className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                liked
                  ? "text-accent"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} />
              <span className="text-xs">{formatCount(likeCount)}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleBookmark}
              aria-pressed={bookmarked}
              aria-label="Bookmark"
              className={`flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                bookmarked
                  ? "text-accent"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-current" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Share zoop"
              className="flex items-center gap-1 text-muted hover:text-accent p-2 rounded-lg hover:bg-accent-tint transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-badge-open-text" />
                  <span className="text-[11px] font-medium text-badge-open-text">Copied</span>
                </>
              ) : (
                <Share className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Inline Card-Rail Drawer */}
          {railOpen && (
            <div className="mt-3 pt-3 border-t border-border space-y-3">
              {loadingCards ? (
                <div className="flex items-center gap-2 text-xs text-muted py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading card-rail...
                </div>
              ) : cards.length > 0 ? (
                <div className="space-y-2">
                  {cards.map((card) => (
                    <div
                      key={card.id}
                      className="p-2.5 rounded-xl bg-subtle border border-border text-xs"
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="font-bold text-text-primary">
                          {card.author.displayName}
                        </span>
                        <span className="text-muted">@{card.author.username}</span>
                      </div>
                      <p className="text-text-primary leading-relaxed">{card.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">
                  Be the first to add a card to this rail.
                </p>
              )}

              {replyNotice && (
                <p
                  className={`text-xs ${
                    replyNotice.kind === "info"
                      ? "text-badge-open-text"
                      : "text-badge-closed-text"
                  }`}
                >
                  {replyNotice.text}
                </p>
              )}

              <form onSubmit={handlePostCard} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={
                    zoop.cardType === "CLOSED"
                      ? "Request to add a card..."
                      : "Add a card to the rail..."
                  }
                  className="flex-1 px-3 py-1.5 rounded-full bg-subtle border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || postingReply}
                  aria-label="Send card"
                  className="px-3 py-1.5 rounded-full bg-accent hover:bg-accent-hover disabled:bg-subtle disabled:text-text-muted disabled:border disabled:border-border text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Report Violation Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report violation"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-badge-closed-text" />
                <h3 className="text-sm font-bold text-text-primary">Report Violation</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close"
                className="p-1 rounded-full text-muted hover:text-text-primary hover:bg-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportSubmitted ? (
              <div className="p-6 text-center space-y-2">
                <Check className="w-8 h-8 text-badge-open-text mx-auto" />
                <p className="text-sm font-bold text-text-primary">Report submitted</p>
                <p className="text-xs text-muted">
                  Our moderation team will review this against zoopcard&apos;s safety policies.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="p-4 space-y-3">
                <p className="text-xs text-muted">
                  Select the policy category this zoop violates:
                </p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {VIOLATION_RULES.map((rule) => (
                    <label
                      key={rule.category}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        reportCategory === rule.category
                          ? "bg-accent-tint border-accent"
                          : "bg-subtle border-border hover:border-text-muted/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`report-${zoop.id}`}
                        checked={reportCategory === rule.category}
                        onChange={() => setReportCategory(rule.category)}
                        className="mt-0.5 accent-[var(--accent-primary)]"
                      />
                      <div>
                        <p className="text-xs font-bold text-text-primary">{rule.label}</p>
                        <p className="text-[11px] text-muted leading-snug">{rule.summary}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional context for reviewers..."
                  maxLength={500}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-xs text-text-primary resize-none focus:outline-none focus:bg-card focus:border-accent"
                />

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="px-4 py-1.5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {submittingReport ? "Submitting..." : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
