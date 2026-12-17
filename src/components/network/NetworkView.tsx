"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Search, UserCheck, Users, X } from "lucide-react";
import FollowButton from "@/components/profile/FollowButton";

type NetworkTab = "followers" | "following" | "mutuals" | "discover";

interface NetworkUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  bio: string | null;
  verified: boolean;
  isOnline?: boolean;
  following: boolean;
  followsYou?: boolean;
  isSelf?: boolean;
}

export default function NetworkView() {
  const [activeTab, setActiveTab] = useState<NetworkTab>("followers");
  const [query, setQuery] = useState("");
  const [followers, setFollowers] = useState<NetworkUser[]>([]);
  const [following, setFollowing] = useState<NetworkUser[]>([]);
  const [discover, setDiscover] = useState<NetworkUser[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [followersRes, followingRes, exploreRes] = await Promise.all([
        fetch("/api/follows?type=followers&userId=me"),
        fetch("/api/follows?type=following&userId=me"),
        fetch("/api/explore"),
      ]);
      const [followersData, followingData, exploreData] = await Promise.all([
        followersRes.ok ? followersRes.json() : null,
        followingRes.ok ? followingRes.json() : null,
        exploreRes.ok ? exploreRes.json() : null,
      ]);

      const followerList: NetworkUser[] = Array.isArray(followersData?.users)
        ? followersData.users
        : [];
      const followingList: NetworkUser[] = Array.isArray(followingData?.users)
        ? followingData.users
        : [];
      const followerIds = new Set(followerList.map((u) => u.id));

      setFollowers(followerList);
      setFollowing(followingList);
      setDiscover(
        Array.isArray(exploreData?.creators)
          ? exploreData.creators.map((c: NetworkUser) => ({
              ...c,
              followsYou: followerIds.has(c.id),
            }))
          : []
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const handler = () => void loadAll();
    window.addEventListener("zoopcard-follow-change", handler);
    return () => window.removeEventListener("zoopcard-follow-change", handler);
  }, [loadAll]);

  const mutuals = useMemo(
    () => followers.filter((u) => u.following),
    [followers]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const displayedUsers = useMemo(() => {
    const source =
      activeTab === "followers"
        ? followers
        : activeTab === "following"
        ? following
        : activeTab === "mutuals"
        ? mutuals
        : discover;

    if (!normalizedQuery) return source;
    return source.filter(
      (u) =>
        u.displayName.toLowerCase().includes(normalizedQuery) ||
        u.username.toLowerCase().includes(normalizedQuery) ||
        (u.bio ?? "").toLowerCase().includes(normalizedQuery)
    );
  }, [activeTab, followers, following, mutuals, discover, normalizedQuery]);

  const tabs: { id: NetworkTab; label: string; count?: number }[] = [
    { id: "followers", label: "Followers", count: followers.length },
    { id: "following", label: "Following", count: following.length },
    { id: "mutuals", label: "Mutuals", count: mutuals.length },
    { id: "discover", label: "Discover" },
  ];

  return (
    <div className="pb-20 lg:pb-6">
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              aria-label="Back to home"
              className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors lg:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Users className="w-5 h-5 text-accent" />
            <h1 className="text-lg font-bold tracking-tight text-text-primary">Network</h1>
          </div>
          <span className="text-xs text-muted">
            {followers.length} {followers.length === 1 ? "follower" : "followers"} ·{" "}
            {following.length} following
          </span>
        </div>

        <div className="px-4 pb-2.5">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter people by name or @handle"
              aria-label="Filter network"
              className="w-full pl-10 pr-9 py-2 rounded-full bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <nav aria-label="Network sections" className="flex items-center px-1 sm:px-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit px-2.5 sm:px-3 py-3 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  isActive
                    ? "font-bold text-text-primary border-accent"
                    : "font-medium text-muted border-transparent hover:text-text-primary"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      isActive ? "bg-accent-tint text-accent" : "bg-subtle text-muted"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading your network...
        </div>
      ) : displayedUsers.length > 0 ? (
        <div className="divide-y divide-border">
          {displayedUsers.map((person) => (
            <div
              key={person.id}
              className="px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-subtle/50 transition-colors"
            >
              <Link href={`/u/${person.username}`} className="flex items-start gap-3 flex-1 min-w-0">
                <div className="relative w-10 h-10 shrink-0">
                  <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm">
                    {person.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={person.avatar}
                        alt={person.displayName}
                        width={40}
                        height={40}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      person.displayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  {person.isOnline && (
                    <span
                      title="Online"
                      aria-label="Online"
                      className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-sm font-bold text-text-primary truncate hover:underline">
                      {person.displayName}
                    </span>
                    {person.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                    {person.followsYou && !person.isSelf && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-border text-muted">
                        Follows you
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted truncate">@{person.username}</p>
                  {person.bio && (
                    <p className="text-xs text-text-secondary mt-1 line-clamp-2">{person.bio}</p>
                  )}
                </div>
              </Link>

              {!person.isSelf && (
                <FollowButton
                  userId={person.id}
                  initialFollowing={person.following}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto mb-3 text-text-muted">
            {activeTab === "mutuals" ? (
              <UserCheck className="w-5 h-5" />
            ) : (
              <Users className="w-5 h-5" />
            )}
          </div>
          <p className="text-sm font-semibold text-text-primary">
            {normalizedQuery
              ? "No matching accounts"
              : activeTab === "followers"
              ? "No followers yet"
              : activeTab === "following"
              ? "Not following anyone yet"
              : activeTab === "mutuals"
              ? "No mutual follows yet"
              : "No suggestions available"}
          </p>
          <p className="text-xs text-muted mt-1">
            {activeTab === "discover"
              ? "New creators will appear here as they join zoopcard."
              : "Follow creators in Discover or Explore to grow your network."}
          </p>
        </div>
      )}
    </div>
  );
}
