"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Clock,
  CheckCircle2,
  SlidersHorizontal,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import FollowButton from "@/components/profile/FollowButton";
import type { CardType, ZoopData } from "@/types";

type SearchTab = "top" | "latest" | "people" | "open" | "media";

interface SearchPerson {
  id: string;
  displayName: string;
  username: string;
  avatar?: string | null;
  bio: string | null;
  followersCount: number;
  verified: boolean;
  following: boolean;
}

const RECENT_KEY = "zoopcard-recent-searches";
const RECENT_EVENT = "zoopcard-recent-searches-change";
const MAX_RECENT = 6;
const EMPTY_RECENT: string[] = [];

const tabs: { id: SearchTab; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "latest", label: "Latest" },
  { id: "people", label: "People" },
  { id: "open", label: "Open Cards" },
  { id: "media", label: "Media" },
];

const cardFilters: { id: "ALL" | CardType; label: string }[] = [
  { id: "ALL", label: "All types" },
  { id: "OPEN", label: "Open" },
  { id: "CLOSED", label: "Closed" },
  { id: "CIRCLE", label: "Circle" },
];

let cachedRawRecent: string | null = null;
let cachedParsedRecent: string[] = EMPTY_RECENT;

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return EMPTY_RECENT;
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (raw === cachedRawRecent) return cachedParsedRecent;
    cachedRawRecent = raw;
    if (!raw) {
      cachedParsedRecent = EMPTY_RECENT;
      return cachedParsedRecent;
    }
    const parsed = JSON.parse(raw);
    cachedParsedRecent = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : EMPTY_RECENT;
    return cachedParsedRecent;
  } catch {
    return EMPTY_RECENT;
  }
}

function writeRecentSearches(items: string[]) {
  try {
    const raw = JSON.stringify(items);
    cachedRawRecent = raw;
    cachedParsedRecent = items;
    window.localStorage.setItem(RECENT_KEY, raw);
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(RECENT_EVENT));
}

function subscribeRecent(callback: () => void) {
  window.addEventListener(RECENT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(RECENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export default function SearchView({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<SearchTab>("top");
  const [cardFilter, setCardFilter] = useState<"ALL" | CardType>("ALL");
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(Boolean(initialQuery.trim()));

  const recentSearches = useSyncExternalStore(
    subscribeRecent,
    readRecentSearches,
    () => EMPTY_RECENT
  );

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!trimmedQuery) return;
    let cancelled = false;

    fetch(`/api/search?q=${encodeURIComponent(trimmedQuery)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setPeople(Array.isArray(data.people) ? data.people : []);
        setZoops(Array.isArray(data.zoops) ? data.zoops : []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [trimmedQuery]);

  function commitSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setLoading(true);
    const next = [
      clean,
      ...recentSearches.filter((r) => r.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, MAX_RECENT);
    writeRecentSearches(next);
    router.replace(`/search?q=${encodeURIComponent(clean)}`, { scroll: false });
  }

  function handleClear() {
    setQuery("");
    setPeople([]);
    setZoops([]);
    setCardFilter("ALL");
    router.replace("/search", { scroll: false });
  }

  function handlePickRecent(term: string) {
    setQuery(term);
    commitSearch(term);
  }

  function removeRecent(term: string) {
    writeRecentSearches(recentSearches.filter((r) => r !== term));
  }

  const matchedZoops = useMemo(() => {
    const filtered = zoops.filter((z) => {
      if (activeTab === "open" && z.cardType !== "OPEN") return false;
      if (activeTab === "media" && z.media.length === 0) return false;
      if (cardFilter !== "ALL" && z.cardType !== cardFilter) return false;
      return true;
    });

    if (activeTab === "latest") {
      return [...filtered].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return [...filtered].sort(
      (a, b) => b.likeCount + b.rezoopCount * 2 - (a.likeCount + a.rezoopCount * 2)
    );
  }, [zoops, activeTab, cardFilter]);

  const hasResults =
    activeTab === "people"
      ? people.length > 0
      : matchedZoops.length > 0 || (activeTab === "top" && people.length > 0);

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Search Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitSearch(query);
          }}
          className="px-4 pt-3 pb-2 flex items-center gap-2"
        >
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
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                if (val.trim()) setLoading(true);
              }}
              placeholder="Search live zoop, @handles, or people..."
              aria-label="Search zoopcard"
              autoFocus
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* Result Tabs */}
        {trimmedQuery && (
          <nav aria-label="Search result categories" className="flex items-center px-1 sm:px-2 overflow-x-auto no-scrollbar">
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
        )}
      </header>

      {/* Zero-Query State */}
      {!trimmedQuery ? (
        <div className="divide-y divide-border">
          {recentSearches.length > 0 ? (
            <section aria-label="Recent searches" className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-text-primary">Recent searches</h2>
                <button
                  type="button"
                  onClick={() => writeRecentSearches([])}
                  className="text-xs font-medium text-accent hover:text-accent-hover cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1">
                {recentSearches.map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between gap-2 -mx-2 px-2 py-2 rounded-xl hover:bg-subtle transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handlePickRecent(item)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-text-muted flex-shrink-0" />
                      <span className="text-sm text-text-primary truncate">{item}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecent(item)}
                      aria-label={`Remove ${item} from recent searches`}
                      className="p-1 rounded-full text-text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-text-primary">Search zoopcard</p>
              <p className="text-xs text-muted mt-1">
                Find people, zoop, and #hashtags across the platform.
              </p>
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Searching...
        </div>
      ) : (
        <div>
          {/* Card-type filter chips */}
          {activeTab !== "people" && activeTab !== "open" && (
            <div className="px-4 py-2.5 border-b border-border flex items-center gap-2 overflow-x-auto">
              <SlidersHorizontal className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
              {cardFilters.map((f) => {
                const active = cardFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCardFilter(f.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? "bg-cta-dark text-cta-dark-text"
                        : "bg-subtle text-muted border border-border hover:text-text-primary"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* People matches */}
          {(activeTab === "people" || (activeTab === "top" && people.length > 0)) && (
            <section aria-label="People results" className="border-b border-border">
              {activeTab === "top" && (
                <div className="px-4 pt-3 pb-1 flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted">People</h2>
                  {people.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("people")}
                      className="text-xs font-semibold text-accent hover:text-accent-hover cursor-pointer"
                    >
                      View all ({people.length})
                    </button>
                  )}
                </div>
              )}

              <div className="divide-y divide-border">
                {(activeTab === "top" ? people.slice(0, 2) : people).map((person) => (
                  <div
                    key={person.id}
                    className="p-4 flex items-start gap-3 hover:bg-subtle/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-subtle border border-border overflow-hidden flex items-center justify-center text-text-primary font-bold text-sm flex-shrink-0">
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
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/u/${person.username}`} className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="text-sm font-bold text-text-primary truncate hover:underline">
                              {person.displayName}
                            </p>
                            {person.verified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-muted truncate">
                            @{person.username} · {person.followersCount} followers
                          </p>
                        </Link>
                        <FollowButton
                          userId={person.id}
                          initialFollowing={person.following}
                          onToggle={(next) =>
                            setPeople((prev) =>
                              prev.map((p) => (p.id === person.id ? { ...p, following: next } : p))
                            )
                          }
                        />
                      </div>
                      {person.bio && (
                        <p className="text-sm text-text-primary mt-1 leading-relaxed">{person.bio}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Zoop Results */}
          {activeTab !== "people" && matchedZoops.length > 0 && (
            <section aria-label="Zoop results" className="divide-y divide-border">
              {matchedZoops.map((zoop) => (
                <div key={zoop.id} className="p-4">
                  <ZoopCard zoop={zoop} />
                </div>
              ))}
            </section>
          )}

          {/* Empty State */}
          {!hasResults && (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-text-primary">
                No results for &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="text-xs text-muted mt-1">
                Try checking your spelling or searching for a broader keyword.
              </p>
              <button
                type="button"
                onClick={handleClear}
                className="mt-4 px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover transition-colors cursor-pointer"
              >
                Clear search
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
