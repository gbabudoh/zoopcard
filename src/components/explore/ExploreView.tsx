"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  X,
  TrendingUp,
  Globe,
  Users,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import type { ZoopData } from "@/types";

type ExploreTab = "trending" | "for-you" | "open" | "circles" | "creators";

interface LiveTrend {
  tag: string;
  count: number;
}

interface LiveCreator {
  id: string;
  displayName: string;
  username: string;
  bio: string | null;
  followersCount: number;
  verified: boolean;
  following: boolean;
}

const tabs: { id: ExploreTab; label: string }[] = [
  { id: "trending", label: "Trending" },
  { id: "for-you", label: "For You" },
  { id: "open", label: "Open Cards" },
  { id: "circles", label: "Circles" },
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
      if (activeTab === "open" && z.cardType !== "OPEN") return false;
      if (activeTab === "circles" && z.cardType !== "CIRCLE") return false;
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

  async function toggleFollow(userId: string) {
    setCreators((prev) =>
      prev.map((c) => (c.id === userId ? { ...c, following: !c.following } : c))
    );
    try {
      const res = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId }),
      });
      if (res.ok) {
        const data = await res.json();
        setCreators((prev) =>
          prev.map((c) => (c.id === userId ? { ...c, following: !!data.following } : c))
        );
      }
    } catch {
      // Ignore network errors.
    }
  }

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Search & Tabs Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics, zoops, or creators"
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
        <nav aria-label="Explore categories" className="flex items-center px-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-fit px-3 py-3 text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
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
                    <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center text-text-primary font-bold text-sm flex-shrink-0">
                      {creator.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="text-sm font-bold text-text-primary truncate">
                              {creator.displayName}
                            </p>
                            {creator.verified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-muted truncate">
                            @{creator.username} · {creator.followersCount} followers
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFollow(creator.id)}
                          className={`text-xs font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                            creator.following
                              ? "bg-subtle text-text-primary border border-border hover:border-text-muted/50"
                              : "bg-cta-dark text-cta-dark-text hover:bg-cta-dark-hover"
                          }`}
                        >
                          {creator.following ? "Following" : "Follow"}
                        </button>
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
                ) : activeTab === "circles" ? (
                  <Users className="w-4 h-4 text-badge-circle-text" />
                ) : (
                  <Sparkles className="w-4 h-4 text-accent" />
                )}
                <h2 className="text-sm font-bold text-text-primary">
                  {activeTab === "open"
                    ? "Open Cards — Anyone can reply"
                    : activeTab === "circles"
                    ? "Circle Cards — Community threads"
                    : activeTab === "for-you"
                    ? "Picked For You"
                    : "Popular in Explore"}
                </h2>
              </div>

              {filteredZoops.length > 0 ? (
                <div className="divide-y divide-border">
                  {filteredZoops.map((zoop) => (
                    <div key={zoop.id} className="p-4">
                      <ZoopCard zoop={zoop} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-12 text-center">
                  <p className="text-sm font-semibold text-text-primary">No zoops yet</p>
                  <p className="text-xs text-muted mt-1">
                    {query || selectedTag
                      ? "No zoops match your current filter."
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
