"use client";

import { startTransition, useEffect, useRef, useState } from "react";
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
  Pencil,
  Eye,
  Smile,
  Archive,
  ArchiveRestore,
  Trash2,
  VolumeX,
  Ban,
} from "lucide-react";
import { VIOLATION_RULES, type ViolationCategoryKey } from "@/lib/safety";
import { extractVideoLinksFromText, stripVideoLinksFromText } from "@/lib/video-embed";
import VideoEmbedCard from "@/components/zoop/VideoEmbedCard";
import EmojiPicker from "@/components/zoop/EmojiPicker";
import Avatar from "@/components/ui/Avatar";
import type { CardData, ZoopData } from "@/types";
import SponsoredAdCard from "@/components/ads/SponsoredAdCard";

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

function renderRichCardText(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+|#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline break-all"
        >
          {part}
        </a>
      );
    }
    if (part.startsWith("#")) {
      return (
        <Link
          key={idx}
          href={`/search?q=${encodeURIComponent(part.slice(1))}`}
          className="text-accent font-medium hover:underline"
        >
          {part}
        </Link>
      );
    }
    if (part.startsWith("@")) {
      return (
        <Link
          key={idx}
          href={`/u/${encodeURIComponent(part.slice(1))}`}
          className="text-accent font-medium hover:underline"
        >
          {part}
        </Link>
      );
    }
    return part;
  });
}

let cachedCurrentUserIdPromise: Promise<string | null> | null = null;

function getCurrentUserId(): Promise<string | null> {
  if (!cachedCurrentUserIdPromise) {
    cachedCurrentUserIdPromise = fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => (data?.profile?.id ? String(data.profile.id) : null))
      .catch(() => null);
  }
  return cachedCurrentUserIdPromise;
}

export default function ZoopCard({
  zoop,
  onRemoved,
  onArchivedChange,
}: {
  zoop: ZoopData;
  onRemoved?: (id: string) => void;
  onArchivedChange?: (id: string, archived: boolean) => void;
}) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isArchived, setIsArchived] = useState(!!zoop.archived);
  const [removed, setRemoved] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCurrentUserId().then((id) => {
      if (!cancelled) setCurrentUserId(id);
    });
    return () => {
      cancelled = true;
    };
  }, []);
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
  const [replyMode, setReplyMode] = useState<"write" | "preview">("write");
  const [showReplyEmoji, setShowReplyEmoji] = useState(false);
  const replyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [postingReply, setPostingReply] = useState(false);
  const [replyNotice, setReplyNotice] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ViolationCategoryKey>("HARASSMENT");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [hiddenBySafety, setHiddenBySafety] = useState(false);

  async function handleSafetyAction(kind: "mute" | "block") {
    setMenuOpen(false);
    try {
      const endpoint = kind === "mute" ? "/api/mutes" : "/api/blocks";
      const payload =
        kind === "mute"
          ? { targetUserId: zoop.author.id, muted: true }
          : { targetUserId: zoop.author.id, blocked: true };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setHiddenBySafety(true);
      }
    } catch {
      // Ignore transient errors.
    }
  }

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
        setReplyMode("write");
        setShowReplyEmoji(false);
        return;
      }

      if (res.ok) {
        const data = await res.json().catch(() => null);
        const createdCard: CardData | null = data?.card ?? (data?.id ? data : null);
        if (createdCard) {
          setCards((prev) => [...prev, createdCard]);
          setCardCount((c) => c + 1);
          setReplyText("");
          setReplyMode("write");
          setShowReplyEmoji(false);
          return;
        }
      }

      const err = await res.json().catch(() => null);
      setReplyNotice({
        kind: "error",
        text:
          err?.error ??
          (res.status === 401
            ? "Please sign in to add a card."
            : "Could not post card right now."),
      });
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

  async function handleToggleArchive() {
    if (archiving) return;
    const nextArchived = !isArchived;
    setArchiving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/zoops/${encodeURIComponent(zoop.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: nextArchived }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setActionError(err?.error ?? "Could not update zoop.");
        return;
      }
      setIsArchived(nextArchived);
      setMenuOpen(false);
      onArchivedChange?.(zoop.id, nextArchived);
      if (!onArchivedChange && nextArchived) {
        setRemoved(true);
      }
    } catch {
      setActionError("Could not update zoop right now.");
    } finally {
      setArchiving(false);
    }
  }

  async function handleDeleteZoop() {
    if (deleting) return;
    setDeleting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/zoops/${encodeURIComponent(zoop.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setActionError(err?.error ?? "Could not delete zoop.");
        return;
      }
      setDeleteConfirmOpen(false);
      setMenuOpen(false);
      onRemoved?.(zoop.id);
      if (!onRemoved) {
        setRemoved(true);
      }
    } catch {
      setActionError("Could not delete zoop right now.");
    } finally {
      setDeleting(false);
    }
  }

  if (removed || hiddenBySafety) return null;

  const isAuthor = !!currentUserId && currentUserId === zoop.author.id;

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
            <Avatar src={zoop.author.avatar} name={zoop.author.displayName} alt="" className="rounded-full" />
          </div>
        </Link>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
              <div className="inline-flex items-center gap-1 min-w-0">
                <Link
                  href={`/u/${zoop.author.username}`}
                  className="font-bold text-sm hover:underline cursor-pointer break-words"
                >
                  {zoop.author.displayName}
                </Link>
                {zoop.author.verified && (
                  <svg className="w-4 h-4 text-accent flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 text-muted text-xs sm:text-sm min-w-0">
                <span className="break-all">@{zoop.author.username}</span>
                <span>·</span>
                <span className="flex-shrink-0">
                  <RelativeTime dateStr={zoop.createdAt} />
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
              <CardTypeBadge type={zoop.cardType} />
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More options"
                className="text-muted hover:text-foreground p-1.5 rounded-lg hover:bg-subtle opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="absolute top-full right-0 mt-1 w-48 bg-card border border-border rounded-xl shadow-lg py-1 z-20">
                  {isAuthor && (
                    <>
                      <button
                        type="button"
                        disabled={archiving}
                        onClick={() => void handleToggleArchive()}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-subtle flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {isArchived ? (
                          <ArchiveRestore className="w-3.5 h-3.5 text-accent" />
                        ) : (
                          <Archive className="w-3.5 h-3.5 text-muted" />
                        )}
                        {archiving
                          ? "Updating..."
                          : isArchived
                          ? "Unarchive zoop"
                          : "Archive zoop"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setActionError(null);
                          setDeleteConfirmOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-badge-closed-text hover:bg-subtle flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete zoop
                      </button>
                      <div className="my-1 border-t border-border" />
                    </>
                  )}
                  {!isAuthor && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSafetyAction("mute")}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-subtle flex items-center gap-2 cursor-pointer"
                      >
                        <VolumeX className="w-3.5 h-3.5 text-muted" />
                        Mute @{zoop.author.username}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSafetyAction("block")}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-badge-closed-text hover:bg-subtle flex items-center gap-2 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Block @{zoop.author.username}
                      </button>
                      <div className="my-1 border-t border-border" />
                    </>
                  )}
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

          {/* Body & Video Link Embeds */}
          {(() => {
            const embeds = extractVideoLinksFromText(zoop.content);
            const displayText =
              embeds.length > 0 ? stripVideoLinksFromText(zoop.content) : zoop.content;
            return (
              <>
                {displayText && (
                  <p className="text-[15px] leading-relaxed mb-3 whitespace-pre-wrap">
                    {displayText}
                  </p>
                )}
                {embeds.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {embeds.map((embed) => (
                      <VideoEmbedCard key={embed.embedUrl} embed={embed} />
                    ))}
                  </div>
                )}
              </>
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
                    width={640}
                    height={360}
                    loading="lazy"
                    decoding="async"
                    className={
                      zoop.media.length === 1
                        ? "w-full h-auto max-h-[540px] rounded-xl object-contain bg-subtle"
                        : "w-full aspect-video rounded-lg object-cover bg-subtle"
                    }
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
              aria-label={
                railOpen
                  ? "Close card-rail"
                  : zoop.cardType === "CLOSED"
                  ? "Request to add a zoop"
                  : "Open card-rail"
              }
              title={
                railOpen
                  ? "Close card-rail"
                  : zoop.cardType === "CLOSED"
                  ? "Request to add a zoop"
                  : "Open card-rail"
              }
              className={`group/tip relative flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                railOpen
                  ? "text-accent bg-accent-tint"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="text-xs">{formatCount(cardCount)}</span>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg bg-cta-dark text-cta-dark-text text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 transition-opacity shadow-sm z-30"
              >
                {railOpen
                  ? "Close card-rail"
                  : zoop.cardType === "CLOSED"
                  ? "Request to add a zoop"
                  : "Open card-rail"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleRezoop}
              aria-pressed={rezooped}
              aria-label={rezooped ? "Re-zooped" : "Re-zoop"}
              title={rezooped ? "Re-zooped" : "Re-zoop"}
              className={`group/tip relative flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                rezooped
                  ? "text-badge-open-text bg-badge-open-bg"
                  : "text-muted hover:text-badge-open-text hover:bg-badge-open-bg"
              }`}
            >
              <Repeat2 className="w-4 h-4" />
              <span className="text-xs">{formatCount(rezoopCount)}</span>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg bg-cta-dark text-cta-dark-text text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 transition-opacity shadow-sm z-30"
              >
                {rezooped ? "Re-zooped" : "Re-zoop"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleLike}
              aria-pressed={liked}
              aria-label={liked ? "Unlike" : "Like"}
              title={liked ? "Unlike" : "Like"}
              className={`group/tip relative flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                liked
                  ? "text-accent"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} />
              <span className="text-xs">{formatCount(likeCount)}</span>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg bg-cta-dark text-cta-dark-text text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 transition-opacity shadow-sm z-30"
              >
                {liked ? "Unlike" : "Like"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleBookmark}
              aria-pressed={bookmarked}
              aria-label={bookmarked ? "Remove bookmark" : "Bookmark"}
              title={bookmarked ? "Remove bookmark" : "Bookmark"}
              className={`group/tip relative flex items-center gap-1.5 p-2 rounded-lg transition-colors cursor-pointer ${
                bookmarked
                  ? "text-accent"
                  : "text-muted hover:text-accent hover:bg-accent-tint"
              }`}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-current" : ""}`} />
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg bg-cta-dark text-cta-dark-text text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 transition-opacity shadow-sm z-30"
              >
                {bookmarked ? "Remove bookmark" : "Bookmark"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={copied ? "Link copied" : "Share"}
              title={copied ? "Link copied" : "Share"}
              className="group/tip relative flex items-center gap-1 text-muted hover:text-accent p-2 rounded-lg hover:bg-accent-tint transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-badge-open-text" />
                  <span className="text-[11px] font-medium text-badge-open-text">Copied</span>
                </>
              ) : (
                <Share className="w-4 h-4" />
              )}
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-lg bg-cta-dark text-cta-dark-text text-[11px] font-medium whitespace-nowrap opacity-0 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 transition-opacity shadow-sm z-30"
              >
                {copied ? "Link copied" : "Share"}
              </span>
            </button>
          </div>

          {/* Inline Card-Rail Drawer */}
          {railOpen && (
            <div className="mt-3 pt-3 border-t border-border space-y-3">
              <SponsoredAdCard
                kind="ADRAIL"
                cardType={zoop.cardType}
                creatorId={zoop.author.id}
                zoopId={zoop.id}
                compact
              />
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
                      <p className="text-text-primary leading-relaxed whitespace-pre-wrap break-words">
                        {renderRichCardText(card.content)}
                      </p>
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

              <form onSubmit={handlePostCard} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-full bg-subtle p-0.5 border border-border">
                    <button
                      type="button"
                      onClick={() => setReplyMode("write")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                        replyMode === "write"
                          ? "bg-card text-text-primary shadow-sm"
                          : "text-muted hover:text-text-primary"
                      }`}
                    >
                      <Pencil className="w-3 h-3" />
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyMode("preview")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                        replyMode === "preview"
                          ? "bg-card text-text-primary shadow-sm"
                          : "text-muted hover:text-text-primary"
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      Preview
                    </button>
                  </div>
                  <span className="text-[11px] text-muted tabular-nums">
                    {replyText.length}/500
                  </span>
                </div>

                {replyMode === "preview" ? (
                  <div className="min-h-[68px] p-3 rounded-2xl bg-subtle/50 border border-border text-xs text-text-primary leading-relaxed whitespace-pre-wrap break-words">
                    {replyText.trim() ? (
                      renderRichCardText(replyText)
                    ) : (
                      <span className="text-text-muted italic">
                        Nothing to preview yet. Switch to Write to compose your response.
                      </span>
                    )}
                  </div>
                ) : (
                  <textarea
                    ref={replyTextareaRef}
                    rows={2}
                    maxLength={500}
                    spellCheck
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      const el = e.currentTarget;
                      el.style.height = "auto";
                      el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
                    }}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        if (replyText.trim() && !postingReply) {
                          e.currentTarget.form?.requestSubmit();
                        }
                      }
                    }}
                    placeholder={
                      zoop.cardType === "CLOSED"
                        ? "Request to add a card... (Press Enter for a new line)"
                        : "Add a card to the rail... (Press Enter for a new line)"
                    }
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-subtle border border-border text-xs text-text-primary placeholder:text-text-muted leading-relaxed resize-none focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                  />
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReplyEmoji((v) => !v)}
                      aria-label="Insert emoji"
                      title="Insert emoji"
                      className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
                    >
                      <Smile className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] text-text-muted hidden sm:inline">
                      Enter for new line · Ctrl+Enter to send
                    </span>
                    {showReplyEmoji && (
                      <EmojiPicker
                        onSelect={(emoji) => {
                          const el = replyTextareaRef.current;
                          const start = el?.selectionStart ?? replyText.length;
                          const end = el?.selectionEnd ?? replyText.length;
                          const next = (
                            replyText.slice(0, start) +
                            emoji +
                            replyText.slice(end)
                          ).slice(0, 500);
                          setReplyText(next);
                          setShowReplyEmoji(false);
                          requestAnimationFrame(() => {
                            if (el) {
                              el.focus();
                              const pos = Math.min(start + emoji.length, next.length);
                              el.setSelectionRange(pos, pos);
                            }
                          });
                        }}
                        onClose={() => setShowReplyEmoji(false)}
                      />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!replyText.trim() || postingReply}
                    aria-label="Send card"
                    className="px-3.5 py-1.5 rounded-full bg-accent hover:bg-accent-hover disabled:bg-subtle disabled:text-text-muted disabled:border disabled:border-border text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Delete Zoop Confirmation Modal */}
      {deleteConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete zoop"
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-badge-closed-text" />
                <h3 className="text-sm font-bold text-text-primary">Delete Zoop</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs text-text-secondary leading-relaxed">
                Are you sure you want to permanently delete this zoop and all cards on its rail? This action cannot be undone.
              </p>
              {actionError && (
                <p className="text-xs text-badge-closed-text">{actionError}</p>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="px-4 py-1.5 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary hover:border-text-muted/50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteZoop()}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold bg-badge-closed-text text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Violation Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report violation"
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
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
