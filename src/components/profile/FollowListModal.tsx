"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, CheckCircle2, Loader2, Search, Users } from "lucide-react";
import FollowButton from "@/components/profile/FollowButton";

interface FollowUserRow {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  bio: string | null;
  verified: boolean;
  following: boolean;
  followsYou?: boolean;
  isSelf: boolean;
}

export default function FollowListModal({
  userId,
  mode,
  onClose,
}: {
  userId: string;
  mode: "following" | "followers";
  onClose: () => void;
}) {
  const [activeMode, setActiveMode] = useState<"following" | "followers">(mode);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<FollowUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/follows?type=${activeMode}&userId=${encodeURIComponent(userId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.users)) {
          setUsers(data.users);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, activeMode]);

  function switchMode(nextMode: "following" | "followers") {
    if (nextMode === activeMode) return;
    setLoading(true);
    setActiveMode(nextMode);
  }

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.bio ?? "").toLowerCase().includes(q)
    );
  }, [users, query]);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeMode === "following" ? "Following" : "Followers"}
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex justify-center overflow-y-auto"
    >
      <div className="flex w-full max-w-[1280px] items-start pt-14 sm:pt-16 pb-10">
        <div className="hidden lg:block w-64 shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0 px-3 sm:px-4">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[75vh] min-h-[280px] flex flex-col bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-1">
                {(["followers", "following"] as const).map((tab) => {
                  const isActive = activeMode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => switchMode(tab)}
                      className={`px-3 py-3 text-sm capitalize border-b-2 transition-colors cursor-pointer ${
                        isActive
                          ? "font-bold text-text-primary border-accent"
                          : "font-medium text-muted border-transparent hover:text-text-primary"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-border bg-subtle/40">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Filter ${activeMode} by name or @handle`}
                  aria-label={`Filter ${activeMode}`}
                  className="w-full pl-9 pr-8 py-1.5 rounded-full bg-card border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-text-primary cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {loading ? (
                <div className="p-10 flex items-center justify-center gap-2 text-xs text-muted">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading {activeMode}...
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <div className="w-10 h-10 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto text-text-muted">
                    <Users className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-semibold text-text-primary">
                    {query.trim()
                      ? "No matching accounts"
                      : activeMode === "following"
                      ? "Not following anyone yet"
                      : "No followers yet"}
                  </p>
                  <p className="text-xs text-muted">
                    {activeMode === "following"
                      ? "Accounts you follow will appear here."
                      : "People who follow this account will appear here."}
                  </p>
                </div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-subtle/50 transition-colors"
                  >
                    <Link
                      href={`/u/${u.username}`}
                      onClick={onClose}
                      className="flex items-start gap-3 flex-1 min-w-0"
                    >
                      <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm shrink-0">
                        {u.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={u.avatar} alt={u.displayName} className="w-full h-full object-cover" />
                        ) : (
                          u.displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-sm font-bold text-text-primary truncate hover:underline">
                            {u.displayName}
                          </span>
                          {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                          {u.followsYou && !u.isSelf && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-border text-muted">
                              Follows you
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted truncate">@{u.username}</p>
                        {u.bio && (
                          <p className="text-xs text-text-secondary mt-1 line-clamp-2">{u.bio}</p>
                        )}
                      </div>
                    </Link>

                    {!u.isSelf && (
                      <FollowButton
                        userId={u.id}
                        initialFollowing={u.following}
                        onToggle={(next) =>
                          setUsers((prev) =>
                            prev.map((row) => (row.id === u.id ? { ...row, following: next } : row))
                          )
                        }
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        <div className="hidden xl:block w-80 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );

  if (typeof document === "undefined") return modalContent;
  return createPortal(modalContent, document.body);
}
