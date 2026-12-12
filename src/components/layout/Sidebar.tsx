"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Home,
  Search,
  Bell,
  AtSign,
  Mail,
  Users,
  Bookmark,
  User,
  Eye,
  PenSquare,
  Compass,
  Settings,
  BookOpen,
  X,
  LogOut,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import ComposeZoop from "@/components/zoop/ComposeZoop";
import FollowListModal from "@/components/profile/FollowListModal";

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/search", label: "Search", icon: Search },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/notifications?tab=mentions", label: "Mentions", icon: AtSign },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/network", label: "Network", icon: Users },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/views", label: "Profile Views", icon: Eye },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/guide", label: "User Guide", icon: BookOpen },
];

export default function Sidebar({
  user,
}: {
  user?: {
    id?: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    avatar?: string | null;
    followingCount?: number;
    followersCount?: number;
  };
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeNotifTab = searchParams.get("tab");
  const router = useRouter();
  const [composeOpen, setComposeOpen] = useState(false);
  const [followModal, setFollowModal] = useState<"following" | "followers" | null>(null);
  const [counts, setCounts] = useState({
    following: user?.followingCount ?? 0,
    followers: user?.followersCount ?? 0,
  });
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);

  useEffect(() => {
    function syncCounts() {
      fetch("/api/profile")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.profile) {
            setCounts({
              following: data.profile.following ?? 0,
              followers: data.profile.followers ?? 0,
            });
          }
        })
        .catch(() => {});
    }
    window.addEventListener("zoopcard-follow-change", syncCounts);
    return () => window.removeEventListener("zoopcard-follow-change", syncCounts);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    function syncNotifCount() {
      fetch("/api/notifications?countOnly=1")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && typeof data?.unreadCount === "number") {
            setUnreadNotifCount(data.unreadCount);
          }
        })
        .catch(() => {});
    }

    function syncMsgCount() {
      fetch("/api/messages?countOnly=1")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && typeof data?.totalUnreadCount === "number") {
            setUnreadMsgCount(data.totalUnreadCount);
          }
        })
        .catch(() => {});
    }

    syncNotifCount();
    syncMsgCount();
    const intervalId = setInterval(() => {
      syncNotifCount();
      syncMsgCount();
    }, 30_000);
    window.addEventListener("zoopcard-notifications-change", syncNotifCount);
    window.addEventListener("zoopcard-messages-change", syncMsgCount);
    window.addEventListener("focus", syncNotifCount);
    window.addEventListener("focus", syncMsgCount);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener("zoopcard-notifications-change", syncNotifCount);
      window.removeEventListener("zoopcard-messages-change", syncMsgCount);
      window.removeEventListener("focus", syncNotifCount);
      window.removeEventListener("focus", syncMsgCount);
    };
  }, [user?.id]);

  const displayName = user?.name || "User";
  const subLabel = user?.username ? `@${user.username}` : user?.email || "";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <aside className="sticky top-0 h-screen flex flex-col justify-between py-6 px-4 w-64 border-r border-border">
      {/* Logo */}
      <div>
        <Link href="/" className="flex items-center gap-2.5 px-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <span className="text-white font-bold text-lg leading-none">Z</span>
          </div>
          <span className="text-xl font-bold tracking-tight text-text-primary">
            zoopcard
          </span>
        </Link>

        {/* Nav links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              item.href === "/notifications?tab=mentions"
                ? pathname === "/notifications" && activeNotifTab === "mentions"
                : item.href === "/notifications"
                ? pathname === "/notifications" && activeNotifTab !== "mentions"
                : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent-tint text-accent font-semibold"
                    : "text-muted hover:bg-subtle hover:text-text-primary"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-accent" : ""}`} />
                {item.label}
                {item.href === "/notifications" && unreadNotifCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-badge-closed-bg text-badge-closed-text leading-none">
                    {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                  </span>
                )}
                {item.href === "/messages" && unreadMsgCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-badge-closed-bg text-badge-closed-text leading-none">
                    {unreadMsgCount > 99 ? "99+" : unreadMsgCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* New Zoop button */}
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="mt-6 w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-semibold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <PenSquare className="w-4 h-4" />
          New Zoop
        </button>
      </div>

      {/* Bottom theme toggle & user card */}
      <div className="space-y-2">
        <ThemeToggle variant="segmented" />
        <div className="px-3 py-2.5 rounded-xl hover:bg-subtle transition-colors space-y-2">
          <div className="flex items-center gap-3">
            <Link href="/profile" className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm flex-shrink-0">
                {user?.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatar} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  initial
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{displayName}</p>
                <p className="text-xs text-muted truncate">{subLabel}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/welcome" })}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-lg text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {user?.id && (
            <div className="flex items-center gap-3 text-[11px] text-muted pl-1">
              <button
                type="button"
                onClick={() => setFollowModal("following")}
                className="hover:text-text-primary hover:underline cursor-pointer"
              >
                <strong className="text-text-primary">{counts.following}</strong> Following
              </button>
              <button
                type="button"
                onClick={() => setFollowModal("followers")}
                className="hover:text-text-primary hover:underline cursor-pointer"
              >
                <strong className="text-text-primary">{counts.followers}</strong> Followers
              </button>
            </div>
          )}
        </div>
      </div>

      {followModal &&
        user?.id &&
        typeof document !== "undefined" &&
        createPortal(
          <FollowListModal
            userId={user.id}
            mode={followModal}
            onClose={() => setFollowModal(null)}
          />,
          document.body
        )}

      {/* Global New Zoop Modal */}
      {composeOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New Zoop"
            onClick={() => setComposeOpen(false)}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex justify-center overflow-y-auto"
          >
            <div className="flex w-full max-w-[1280px] items-start pt-14 sm:pt-16 pb-10">
              <div className="hidden lg:block w-64 shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0 px-4">
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full bg-card border border-border rounded-2xl shadow-2xl"
                >
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between rounded-t-2xl">
                    <span className="text-sm font-bold text-text-primary">New Zoop</span>
                    <button
                      type="button"
                      onClick={() => setComposeOpen(false)}
                      aria-label="Close composer"
                      className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <ComposeZoop
                    variant="modal"
                    userInitial={initial}
                    userAvatar={user?.avatar}
                    userName={displayName}
                    userHandle={user?.username ?? undefined}
                    onPosted={() => {
                      setComposeOpen(false);
                      router.refresh();
                    }}
                  />
                </div>
              </div>
              <div className="hidden xl:block w-80 shrink-0" aria-hidden="true" />
            </div>
          </div>,
          document.body
        )}
    </aside>
  );
}
