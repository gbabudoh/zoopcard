"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, Loader2, PenSquare } from "lucide-react";
import ComposeZoop from "@/components/zoop/ComposeZoop";
import ZoopCard from "@/components/zoop/ZoopCard";
import SponsoredAdCard from "@/components/ads/SponsoredAdCard";
import ThemeToggle from "@/components/layout/ThemeToggle";
import type { ZoopData } from "@/types";

type FeedTab = "for-you" | "following" | "trending";

const tabs: { id: FeedTab; label: string }[] = [
  { id: "for-you", label: "For You" },
  { id: "following", label: "Following" },
  { id: "trending", label: "Trending" },
];

function normalizeFeedTab(raw: string | null): FeedTab {
  if (raw === "following" || raw === "trending") return raw;
  return "for-you";
}

export default function HomeFeed() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<FeedTab>(() =>
    normalizeFeedTab(searchParams.get("tab"))
  );
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);
  const [followingCount, setFollowingCount] = useState<number | null>(null);

  useEffect(() => {
    const urlTab = normalizeFeedTab(searchParams.get("tab"));
    setActiveTab((prev) => (prev === urlTab ? prev : urlTab));
  }, [searchParams]);

  function handleTabChange(nextTab: FeedTab) {
    if (nextTab === activeTab) return;
    setLoading(true);
    setActiveTab(nextTab);
    router.replace(nextTab === "for-you" ? "/" : `/?tab=${nextTab}`, {
      scroll: false,
    });
  }

  useEffect(() => {
    let cancelled = false;
    function loadCount() {
      fetch("/api/profile")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && typeof data?.profile?.following === "number") {
            setFollowingCount(data.profile.following);
          }
        })
        .catch(() => {});
    }
    loadCount();
    window.addEventListener("zoopcard-follow-change", loadCount);
    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", loadCount);
    };
  }, []);

  const reloadFeed = useCallback(async (tab: FeedTab) => {
    try {
      const url = `/api/zoops?limit=30&tab=${tab}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.items)) {
        setZoops(data.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const url = `/api/zoops?limit=30&tab=${activeTab}`;

    function load() {
      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && Array.isArray(data?.items)) {
            setZoops(data.items);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    load();
    window.addEventListener("zoopcard-follow-change", load);
    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", load);
    };
  }, [activeTab]);

  const visibleZoops = useMemo(() => {
    if (activeTab === "trending") {
      return [...zoops].sort((a, b) => {
        const scoreA = a.likeCount + a.rezoopCount * 2 + a.cardCount * 3;
        const scoreB = b.likeCount + b.rezoopCount * 2 + b.cardCount * 3;
        return scoreB - scoreA;
      });
    }

    return [...zoops].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [zoops, activeTab]);

  return (
    <div className="pb-20 lg:pb-6">
      <h1 className="sr-only">zoopcard — Social, Safer. Conversations on your terms.</h1>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        {/* Mobile logo, explore & theme toggle */}
        <div className="lg:hidden flex items-center justify-between px-4 h-12 border-b border-border/60">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
              <span className="text-white font-bold text-xs">Z</span>
            </div>
            <span className="text-base font-bold tracking-tight text-text-primary">
              zoopcard
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              href="/explore"
              aria-label="Explore"
              className="p-2 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors"
            >
              <Compass className="w-4 h-4" />
            </Link>
            <ThemeToggle variant="compact" />
          </div>
        </div>

        {/* Feed Tabs */}
        <div
          role="tablist"
          aria-label="Home feed tabs"
          className="flex items-center px-2 lg:px-4"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`relative flex-1 min-h-[44px] py-3 text-sm transition-colors cursor-pointer ${
                  isActive
                    ? "font-bold text-text-primary"
                    : "font-medium text-muted hover:text-text-primary"
                }`}
              >
                <span>{tab.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full bg-accent"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Compose */}
      <div className="p-3 sm:p-4 border-b border-border">
        <ComposeZoop onPosted={() => reloadFeed(activeTab)} />
      </div>

      {/* Feed */}
      {loading ? (
        <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading live feed...
        </div>
      ) : visibleZoops.length > 0 ? (
        <div className="divide-y divide-border">
          {visibleZoops.map((zoop, idx) => (
            <div key={zoop.id}>
              <div className="p-4">
                <ZoopCard zoop={zoop} />
              </div>
              {activeTab !== "following" &&
                (idx === 2 || (idx > 2 && (idx - 2) % 7 === 0)) && (
                  <div className="p-4 border-t border-border">
                    <SponsoredAdCard kind="ADSLOT" cardType={zoop.cardType} />
                  </div>
                )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto mb-3 text-text-muted">
            <PenSquare className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            {activeTab === "following" ? "No Zoop from Following yet" : "No Zoop yet"}
          </p>
          <p className="text-xs text-muted mt-1 max-w-xs mx-auto leading-relaxed">
            {activeTab === "following"
              ? followingCount && followingCount > 0
                ? `You follow ${followingCount} ${followingCount === 1 ? "person" : "people"}, and they haven't posted a zoop yet.`
                : "Follow people in Explore or make your first zoop above."
              : "Make your first zoop above — pick Open, Closed, or Circle before you share."}
          </p>
        </div>
      )}
    </div>
  );
}
