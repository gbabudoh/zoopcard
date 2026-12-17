"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  X,
  TrendingUp,
  Globe,
  Lock,
  Users,
  Compass,
  CheckCircle2,
  ArrowUpRight,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import SponsoredAdCard from "@/components/ads/SponsoredAdCard";
import FollowButton from "@/components/profile/FollowButton";
import Avatar from "@/components/ui/Avatar";
import type { ZoopData } from "@/types";

type ExploreTab = "trending" | "for-you" | "open" | "closed" | "circle" | "creators";

interface LiveTrend {
  tag: string;
  count: number;
}

interface LiveCreator {
  id: string;
  displayName: string;
  username: string;
  avatar?: string | null;
  bio: string | null;
  followersCount: number;
  verified: boolean;
  following: boolean;
}

const tabs: { id: ExploreTab; label: string }[] = [
  { id: "trending", label: "Trending" },
  { id: "for-you", label: "For You" },
  { id: "open", label: "Open" },
  { id: "closed", label: "Closed" },
  { id: "circle", label: "Circle" },
  { id: "creators", label: "Creators" },
];

export default function ExploreView() {
  const [activeTab, setActiveTab] = useState<ExploreTab>("trending");
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [trends, setTrends] = useState<LiveTrend[]>([]);
  const [creators, setCreators] = useState<LiveCreator[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/zoops?limit=30").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/explore").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([zoopData, exploreData]) => {
        if (cancelled) return;
        if (Array.isArray(zoopData?.items)) setZoops(zoopData.items);
        if (Array.isArray(exploreData?.trends)) setTrends(exploreData.trends);
        if (Array.isArray(exploreData?.creators)) setCreators(exploreData.creators);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredTopics = useMemo(() => {
    if (!normalizedQuery) return trends;
    return trends.filter((t) => t.tag.toLowerCase().includes(normalizedQuery));
  }, [trends, normalizedQuery]);

  const filteredCreators = useMemo(() => {
    if (!normalizedQuery) return creators;
    return creators.filter(
      (c) =>
        c.displayName.toLowerCase().includes(normalizedQuery) ||
        c.username.toLowerCase().includes(normalizedQuery) ||
        (c.bio ?? "").toLowerCase().includes(normalizedQuery)
    );
  }, [creators, normalizedQuery]);

  const filteredZoops = useMemo(() => {
    return zoops.filter((z) => {
      if (z.cardType === "DIRECT") return false;
      if (activeTab === "open" && z.cardType !== "OPEN") return false;
      if (activeTab === "closed" && z.cardType !== "CLOSED") return false;
      if (activeTab === "circle" && z.cardType !== "CIRCLE") return false;
      if (selectedTag && !z.content.toLowerCase().includes(`#${selectedTag.toLowerCase()}`)) {
        return false;
      }
      if (normalizedQuery) {
        const haystack =
          `${z.content} ${z.author.displayName} ${z.author.username}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [zoops, activeTab, selectedTag, normalizedQuery]);

  return (
    <div className="pb-20 lg:pb-6">
      <h1 className="sr-only">Explore zoopcard — Trending, Open, Closed, Circle, and Creators</h1>
      {/* Sticky Search & Tabs Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 pt-3 pb-2 flex items-center gap-2">
          <Link
            href="/"
            aria-label="Back to home"
            className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors lg:hidden"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics, zoop, or creators"
              aria-label="Search explore"
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs */}
        <nav aria-label="Explore categories" className="flex items-center px-1 sm:px-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit px-2.5 sm:px-3 py-3 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? "font-bold text-text-primary border-accent"
                    : "font-medium text-muted border-transparent hover:text-text-primary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Active Topic Filter Pill */}
      {selectedTag && (
        <div className="px-4 py-2.5 bg-subtle border-b border-border flex items-center justify-between">
          <span className="text-xs font-medium text-text-primary">
            Filtering by <span className="font-semibold text-accent-hover">#{selectedTag}</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className="text-xs font-medium text-muted hover:text-text-primary flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading live explore...
        </div>
      ) : (
        <>
          {/* Trending Topics Section */}
          {activeTab === "trending" && !selectedTag && filteredTopics.length > 0 && (
            <section aria-label="Trending topics" className="border-b border-border">
              <div className="px-4 py-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-accent" />
                  Trending Now
                </h2>
                <span className="text-xs text-muted">Tap a topic to filter</span>
              </div>

              <div className="divide-y divide-border">
                {filteredTopics.map((topic, index) => (
                  <button
                    key={topic.tag}
                    type="button"
                    onClick={() => setSelectedTag(topic.tag)}
                    className="w-full text-left px-4 py-3.5 hover:bg-subtle/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs text-muted mb-0.5">{index + 1} · Trending</p>
                      <p className="text-[15px] font-bold text-text-primary">#{topic.tag}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-xs font-medium text-muted">
                        {topic.count} {topic.count === 1 ? "zoop" : "zoops"}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Creators Directory */}
          {activeTab === "creators" ? (
            <section aria-label="Creators" className="divide-y divide-border">
              {filteredCreators.length > 0 ? (
                filteredCreators.map((creator) => (
                  <div
                    key={creator.id}
                    className="p-4 flex items-start gap-3 hover:bg-subtle/50 transition-colors"
                  >
                    <Link
                      href={`/u/${creator.username}`}
                      className="w-11 h-11 rounded-full bg-subtle border border-border overflow-hidden flex items-center justify-center text-text-primary font-bold text-sm flex-shrink-0"
                    >
                      <Avatar src={creator.avatar} name={creator.displayName} />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/u/${creator.username}`} className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="text-sm font-bold text-text-primary truncate hover:underline">
                              {creator.displayName}
                            </p>
                            {creator.verified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-muted truncate">
                            @{creator.username} · {creator.followersCount} followers
                          </p>
                        </Link>
                        <FollowButton
                          userId={creator.id}
                          initialFollowing={creator.following}
                          onToggle={(next) =>
                            setCreators((prev) =>
                              prev.map((c) => (c.id === creator.id ? { ...c, following: next } : c))
                            )
                          }
                        />
                      </div>
                      {creator.bio && (
                        <p className="text-sm text-text-primary mt-1.5 leading-relaxed">
                          {creator.bio}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-12 text-center">
                  <p className="text-sm font-semibold text-text-primary">No other creators yet</p>
                  <p className="text-xs text-muted mt-1">
                    Registered accounts will appear here automatically.
                  </p>
                </div>
              )}
            </section>
          ) : (
            <section aria-label="Explore zoops">
              <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                {activeTab === "open" ? (
                  <Globe className="w-4 h-4 text-badge-open-text" />
                ) : activeTab === "closed" ? (
                  <Lock className="w-4 h-4 text-badge-closed-text" />
                ) : activeTab === "circle" ? (
                  <Users className="w-4 h-4 text-badge-circle-text" />
                ) : (
                  <Compass className="w-4 h-4 text-accent" />
                )}
                <h2 className="text-sm font-bold text-text-primary">
                  {activeTab === "open"
                    ? "Open — Anyone can reply"
                    : activeTab === "closed"
                    ? "Closed — Approved replies only"
                    : activeTab === "circle"
                    ? "Circle — Community threads"
                    : activeTab === "for-you"
                    ? "Picked For You"
                    : "Popular in Explore"}
                </h2>
              </div>

              {filteredZoops.length > 0 ? (
                <div className="divide-y divide-border">
                  {filteredZoops.map((zoop, idx) => (
                    <div key={zoop.id}>
                      <div className="p-4">
                        <ZoopCard zoop={zoop} />
                      </div>
                      {idx === 1 && (
                        <div className="p-4 border-t border-border">
                          <SponsoredAdCard kind="ADSLOT" cardType={zoop.cardType} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-12 text-center">
                  <p className="text-sm font-semibold text-text-primary">No Zoop yet</p>
                  <p className="text-xs text-muted mt-1">
                    {query || selectedTag
                      ? "No Zoop match your current filter."
                      : "Post a zoop on Home to see it appear in Explore."}
                  </p>
                  {(query || selectedTag) && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setSelectedTag(null);
                      }}
                      className="mt-4 px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover transition-colors cursor-pointer"
                    >
                      Reset filters
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
