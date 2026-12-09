"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, PenSquare } from "lucide-react";
import ComposeZoop from "@/components/zoop/ComposeZoop";
import ZoopCard from "@/components/zoop/ZoopCard";
import ThemeToggle from "@/components/layout/ThemeToggle";
import type { ZoopData } from "@/types";

type FeedTab = "for-you" | "following" | "trending";

const tabs: { id: FeedTab; label: string }[] = [
  { id: "for-you", label: "For You" },
  { id: "following", label: "Following" },
  { id: "trending", label: "Trending" },
];

export default function HomeFeed() {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);

  const reloadFeed = useCallback(async (tab: FeedTab) => {
    try {
      const url = tab === "following" ? "/api/zoops?limit=30&tab=following" : "/api/zoops?limit=30";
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
    const url =
      activeTab === "following" ? "/api/zoops?limit=30&tab=following" : "/api/zoops?limit=30";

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

    return () => {
      cancelled = true;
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
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        {/* Mobile logo & theme toggle */}
        <div className="lg:hidden flex items-center justify-between px-4 h-12 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
              <span className="text-white font-bold text-xs">Z</span>
            </div>
            <span className="text-base font-bold tracking-tight text-text-primary">
              zoopcard
            </span>
          </div>
          <ThemeToggle variant="compact" />
        </div>

        {/* Feed Tabs */}
        <nav aria-label="Home feed tabs" className="flex items-center px-2 lg:px-4">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={isActive}
                className={`flex-1 py-3 text-sm border-b-2 transition-colors cursor-pointer ${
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

      {/* Compose */}
      <div className="p-4 border-b border-border">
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
          {visibleZoops.map((zoop) => (
            <div key={zoop.id} className="p-4">
              <ZoopCard zoop={zoop} />
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto mb-3 text-text-muted">
            <PenSquare className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            {activeTab === "following" ? "No zoops from Following yet" : "No zoops yet"}
          </p>
          <p className="text-xs text-muted mt-1 max-w-xs mx-auto leading-relaxed">
            {activeTab === "following"
              ? "Follow people in Explore or post your first zoop above."
              : "Be the first to post a zoop above and start the conversation."}
          </p>
        </div>
      )}
    </div>
  );
}
