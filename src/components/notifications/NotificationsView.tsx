"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Heart,
  MessageSquare,
  Repeat2,
  UserPlus,
  Lock,
  CheckCheck,
  Check,
  X,
  ArrowLeft,
  Loader2,
  Trash2,
} from "lucide-react";
import FollowButton from "@/components/profile/FollowButton";
import FollowListModal from "@/components/profile/FollowListModal";

type NotificationTab = "all" | "requests" | "mentions" | "likes" | "follows";
type NotificationKind = "request" | "reply" | "mention" | "like" | "rezoop" | "follow";

interface NotificationItem {
  id: string;
  kind: NotificationKind;
  actorId: string;
  actorName: string;
  actorHandle: string;
  message: string;
  snippet?: string;
  createdAt: string;
  unread: boolean;
  approvalStatus?: "PENDING" | "APPROVED" | "DECLINED";
  followingBack?: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatUtcShort(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

function formatRelative(date: Date, nowMs: number): string {
  const seconds = Math.floor((nowMs - date.getTime()) / 1000);
  if (seconds < 60) return `${Math.max(seconds, 0)}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return formatUtcShort(date);
}

function NotificationTime({ dateStr }: { dateStr: string }) {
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
      {nowMs === null ? formatUtcShort(date) : formatRelative(date, nowMs)}
    </time>
  );
}

const tabs: { id: NotificationTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "requests", label: "Card Requests" },
  { id: "mentions", label: "Mentions" },
  { id: "likes", label: "Likes" },
  { id: "follows", label: "Follows" },
];

function KindIcon({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case "like":
      return (
        <div className="w-8 h-8 rounded-full bg-accent-tint text-accent flex items-center justify-center flex-shrink-0">
          <Heart className="w-4 h-4 fill-current" />
        </div>
      );
    case "rezoop":
      return (
        <div className="w-8 h-8 rounded-full bg-badge-open-bg text-badge-open-text flex items-center justify-center flex-shrink-0">
          <Repeat2 className="w-4 h-4" />
        </div>
      );
    case "request":
      return (
        <div className="w-8 h-8 rounded-full bg-badge-closed-bg text-badge-closed-text flex items-center justify-center flex-shrink-0">
          <Lock className="w-4 h-4" />
        </div>
      );
    case "follow":
      return (
        <div className="w-8 h-8 rounded-full bg-subtle border border-border text-text-primary flex items-center justify-center flex-shrink-0">
          <UserPlus className="w-4 h-4" />
        </div>
      );
    default:
      return (
        <div className="w-8 h-8 rounded-full bg-accent-tint text-accent flex items-center justify-center flex-shrink-0">
          <MessageSquare className="w-4 h-4" />
        </div>
      );
  }
}

export default function NotificationsView() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const validTabParam: NotificationTab | null =
    tabParam === "all" ||
    tabParam === "requests" ||
    tabParam === "mentions" ||
    tabParam === "likes" ||
    tabParam === "follows"
      ? tabParam
      : null;

  const [activeTab, setActiveTab] = useState<NotificationTab>(validTabParam ?? "all");
  const [prevTabParam, setPrevTabParam] = useState<NotificationTab | null>(validTabParam);

  if (validTabParam !== prevTabParam) {
    setPrevTabParam(validTabParam);
    setActiveTab(validTabParam ?? "all");
  }
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [followModal, setFollowModal] = useState<"following" | "followers" | null>(null);
  const [followCounts, setFollowCounts] = useState<{ followers: number; following: number } | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    function loadFollowCounts() {
      fetch("/api/profile")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.profile) {
            setFollowCounts({
              followers: data.profile.followers ?? 0,
              following: data.profile.following ?? 0,
            });
          }
        })
        .catch(() => {});
    }

    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.items)) {
          setItems(data.items);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    loadFollowCounts();
    window.addEventListener("zoopcard-follow-change", loadFollowCounts);

    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", loadFollowCounts);
    };
  }, []);

  const unreadCount = useMemo(() => items.filter((i) => i.unread).length, [items]);
  const removableCount = useMemo(
    () => items.filter((i) => !i.id.startsWith("approval-")).length,
    [items]
  );
  const pendingRequestsCount = useMemo(
    () =>
      items.filter((i) => i.kind === "request" && i.approvalStatus === "PENDING").length,
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "requests") return item.kind === "request";
      if (activeTab === "mentions") return item.kind === "mention" || item.kind === "reply";
      if (activeTab === "likes") return item.kind === "like" || item.kind === "rezoop";
      if (activeTab === "follows") return item.kind === "follow";
      return true;
    });
  }, [items, activeTab]);

  async function markAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
    window.dispatchEvent(new Event("zoopcard-notifications-change"));
  }

  async function markOneRead(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    }).catch(() => {});
    window.dispatchEvent(new Event("zoopcard-notifications-change"));
  }

  async function handleRequestAction(id: string, decision: "APPROVED" | "DECLINED") {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, approvalStatus: decision, unread: false } : item
      )
    );

    if (id.startsWith("approval-")) {
      const approvalId = id.slice("approval-".length);
      await fetch("/api/cards/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId, status: decision }),
      }).catch(() => {});
      window.dispatchEvent(new Event("zoopcard-notifications-change"));
    }
  }

  async function removeNotification(id: string) {
    if (id.startsWith("approval-")) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    }).catch(() => {});
    window.dispatchEvent(new Event("zoopcard-notifications-change"));
  }

  async function clearAllNotifications() {
    setItems((prev) => prev.filter((item) => item.id.startsWith("approval-")));
    await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearAll: true }),
    }).catch(() => {});
    window.dispatchEvent(new Event("zoopcard-notifications-change"));
  }

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to home"
              className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors lg:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="text-lg font-bold tracking-tight text-text-primary">Notifications</h1>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-accent-tint text-accent">
                {unreadCount} new
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary hover:border-text-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-accent" />
              Mark all read
            </button>
            <button
              type="button"
              onClick={clearAllNotifications}
              disabled={removableCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary hover:border-badge-closed-text/50 hover:text-badge-closed-text disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <nav aria-label="Notification filters" className="flex items-center px-1 sm:px-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit px-2 sm:px-3 py-3 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  isActive
                    ? "font-bold text-text-primary border-accent"
                    : "font-medium text-muted border-transparent hover:text-text-primary"
                }`}
              >
                {tab.id === "requests" ? (
                  <>
                    <span className="sm:hidden">Requests</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </>
                ) : (
                  <span>{tab.label}</span>
                )}
                {tab.id === "requests" && pendingRequestsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-badge-closed-bg text-badge-closed-text">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {activeTab === "follows" && (
        <div className="px-4 py-2.5 border-b border-border bg-subtle/40 flex items-center justify-between gap-3">
          <span className="text-xs text-muted">Your network</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFollowModal("followers")}
              className="px-3 py-1 rounded-full text-xs font-semibold bg-card border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
            >
              {followCounts ? `${followCounts.followers} ` : ""}Followers
            </button>
            <button
              type="button"
              onClick={() => setFollowModal("following")}
              className="px-3 py-1 rounded-full text-xs font-semibold bg-card border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
            >
              {followCounts ? `${followCounts.following} ` : ""}Following
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading notifications...
        </div>
      ) : filteredItems.length > 0 ? (
        <div className="divide-y divide-border">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              onClick={() => markOneRead(item.id)}
              className={`px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                item.unread ? "bg-accent-tint/35 hover:bg-accent-tint/55" : "hover:bg-subtle/60"
              }`}
            >
              <KindIcon kind={item.kind} />

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-text-primary leading-snug">
                    <Link
                      href={`/u/${item.actorHandle}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-bold hover:underline"
                    >
                      {item.actorName}
                    </Link>{" "}
                    <span className="text-text-secondary">{item.message}</span>
                  </p>
                  <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
                    <span className="text-xs text-muted">
                      <NotificationTime dateStr={item.createdAt} />
                    </span>
                    {item.unread && (
                      <span
                        aria-label="Unread"
                        className="w-2 h-2 rounded-full bg-accent flex-shrink-0"
                      />
                    )}
                    {!item.id.startsWith("approval-") && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void removeNotification(item.id);
                        }}
                        aria-label="Remove notification"
                        title="Remove notification"
                        className="p-1 rounded-lg text-muted hover:text-badge-closed-text hover:bg-subtle transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {item.snippet && (
                  <p className="mt-1.5 text-xs text-muted bg-subtle border border-border rounded-xl px-3 py-2 leading-relaxed">
                    {item.snippet}
                  </p>
                )}

                {item.kind === "request" && (
                  <div
                    className="mt-2.5 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.approvalStatus && item.approvalStatus !== "PENDING" ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                          item.approvalStatus === "APPROVED"
                            ? "bg-badge-open-bg text-badge-open-text"
                            : "bg-subtle text-muted border border-border"
                        }`}
                      >
                        {item.approvalStatus === "APPROVED" ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <X className="w-3 h-3" />
                        )}
                        {item.approvalStatus === "APPROVED" ? "Card approved" : "Declined"}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRequestAction(item.id, "APPROVED")}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-cta-dark text-cta-dark-text hover:bg-cta-dark-hover transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestAction(item.id, "DECLINED")}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    )}
                  </div>
                )}

                {item.kind === "follow" && (
                  <div className="mt-2.5" onClick={(e) => e.stopPropagation()}>
                    <FollowButton
                      userId={item.actorId}
                      initialFollowing={!!item.followingBack}
                      followLabel="Follow back"
                      onToggle={(next) =>
                        setItems((prev) =>
                          prev.map((row) =>
                            row.actorId === item.actorId ? { ...row, followingBack: next } : row
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto mb-3 text-text-muted">
            <Bell className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-text-primary">You&apos;re all caught up</p>
          <p className="text-xs text-muted mt-1">
            Real-time likes, follows, mentions, and card requests will appear here.
          </p>
        </div>
      )}

      {followModal && (
        <FollowListModal
          userId="me"
          mode={followModal}
          onClose={() => setFollowModal(null)}
        />
      )}
    </div>
  );
}
