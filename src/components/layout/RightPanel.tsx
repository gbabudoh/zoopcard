"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, TrendingUp, CheckCircle2 } from "lucide-react";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";
import FollowButton from "@/components/profile/FollowButton";

interface LiveTrend {
  tag: string;
  count: number;
}

interface LiveCreator {
  id: string;
  username: string;
  displayName: string;
  avatar?: string | null;
  verified: boolean;
  following: boolean;
}

export default function RightPanel() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [trends, setTrends] = useState<LiveTrend[]>([]);
  const [creators, setCreators] = useState<LiveCreator[]>([]);
  const [hasAnyCreators, setHasAnyCreators] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    function loadExplore() {
      fetch("/api/explore")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data) {
            const allCreators: LiveCreator[] = Array.isArray(data.creators) ? data.creators : [];
            const rawSuggestions: LiveCreator[] = Array.isArray(data.suggestions)
              ? data.suggestions
              : allCreators.filter((c) => !c.following);
            setHasAnyCreators(allCreators.length > 0);
            setTrends(Array.isArray(data.trends) ? data.trends.slice(0, 5) : []);
            setCreators(rawSuggestions.slice(0, 4));
          }
        })
        .finally(() => {
          if (!cancelled) setLoaded(true);
        });
    }

    loadExplore();
    window.addEventListener("zoopcard-follow-change", loadExplore);
    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", loadExplore);
    };
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <aside className="sticky top-0 h-screen w-80 py-6 px-4 hidden xl:block overflow-y-auto">
      {/* Search */}
      <form onSubmit={handleSearchSubmit} className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search zoopcard"
          aria-label="Search zoopcard"
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
        />
      </form>

      {/* Trending */}
      <div className="bg-card rounded-2xl border border-border p-4 mb-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-bold text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-accent" />
            Trending Zoops
          </h3>
          {trends.length > 0 && (
            <Link href="/explore" className="text-xs font-medium text-accent hover:underline">
              See all
            </Link>
          )}
        </div>
        {!loaded ? (
          <p className="text-xs text-muted">Loading...</p>
        ) : trends.length > 0 ? (
          <div className="space-y-2.5">
            {trends.map((trend) => (
              <Link
                key={trend.tag}
                href={`/search?q=${encodeURIComponent(`#${trend.tag}`)}`}
                className="block hover:bg-subtle -mx-2 px-2 py-1.5 rounded-lg transition-colors"
              >
                <p className="font-semibold text-sm text-accent-hover">#{trend.tag}</p>
                <p className="text-xs text-muted">
                  {trend.count} {trend.count === 1 ? "zoop" : "zoops"}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted leading-relaxed">
            No trending hashtags yet. Use #hashtags in your zoops to surface topics here.
          </p>
        )}
      </div>

      {/* Who to follow */}
      <div className="bg-card rounded-2xl border border-border p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-bold text-base">Who to follow</h3>
          <Link href="/explore" className="text-xs font-medium text-accent hover:underline">
            See all
          </Link>
        </div>
        {!loaded ? (
          <p className="text-xs text-muted">Loading...</p>
        ) : creators.length > 0 ? (
          <div className="space-y-3">
            {creators.map((user) => (
              <div key={user.id} className="flex items-center gap-3">
                <Link
                  href={`/u/${user.username}`}
                  className="flex items-center gap-3 flex-1 min-w-0"
                >
                  <div className="w-9 h-9 rounded-full bg-subtle border border-border overflow-hidden flex items-center justify-center text-text-primary font-bold text-xs shrink-0">
                    {user.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={user.avatar} alt={user.displayName} className="w-full h-full object-cover" />
                    ) : (
                      user.displayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-sm font-semibold truncate hover:underline">
                        {user.displayName}
                      </p>
                      {user.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                    </div>
                    <p className="text-xs text-muted truncate">@{user.username}</p>
                  </div>
                </Link>
                <FollowButton
                  userId={user.id}
                  initialFollowing={user.following}
                  onToggle={(next) =>
                    setCreators((prev) =>
                      prev.map((c) => (c.id === user.id ? { ...c, following: next } : c))
                    )
                  }
                />
              </div>
            ))}
          </div>
        ) : hasAnyCreators ? (
          <p className="text-xs text-muted leading-relaxed">
            You&apos;re caught up!{" "}
            <Link href="/explore" className="text-accent font-medium hover:underline">
              Browse Explore
            </Link>{" "}
            to discover more people.
          </p>
        ) : (
          <p className="text-xs text-muted leading-relaxed">
            You&apos;re the first member here! More people will appear as they join zoopcard.
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="mt-4 px-2 text-[11px] text-text-muted flex flex-wrap items-center gap-x-2.5 gap-y-1 leading-relaxed">
        <Link href="/about" className="hover:text-text-primary hover:underline transition-colors">
          About
        </Link>
        <Link href="/guide" className="hover:text-text-primary hover:underline transition-colors">
          How it works
        </Link>
        <Link href="/faq" className="hover:text-text-primary hover:underline transition-colors">
          FAQ
        </Link>
        <Link href="/guidelines" className="hover:text-text-primary hover:underline transition-colors">
          Guidelines
        </Link>
        <Link href="/privacy" className="hover:text-text-primary hover:underline transition-colors">
          Privacy
        </Link>
        <Link href="/terms" className="hover:text-text-primary hover:underline transition-colors">
          Terms
        </Link>
        <CookieSettingsTrigger className="hover:text-text-primary hover:underline transition-colors cursor-pointer" />
        <span>© 2026 zoopcard</span>
      </footer>
    </aside>
  );
}
