"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, Search, X, Trash2, Loader2 } from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import type { ZoopData } from "@/types";

type BookmarkTab = "all" | "OPEN" | "CLOSED" | "CIRCLE";

const tabs: { id: BookmarkTab; label: string }[] = [
  { id: "all", label: "All Saved" },
  { id: "OPEN", label: "Open" },
  { id: "CLOSED", label: "Closed" },
  { id: "CIRCLE", label: "Circle" },
];

export default function BookmarksView() {
  const [savedZoops, setSavedZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BookmarkTab>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/bookmarks")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.items)) {
          setSavedZoops(data.items);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredZoops = useMemo(() => {
    return savedZoops.filter((z) => {
      if (activeTab !== "all" && z.cardType !== activeTab) return false;
      if (normalizedQuery) {
        const haystack =
          `${z.content} ${z.author.displayName} ${z.author.username}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [savedZoops, activeTab, normalizedQuery]);

  async function handleRemoveOne(id: string) {
    setSavedZoops((prev) => prev.filter((z) => z.id !== id));
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zoopId: id }),
    }).catch(() => {});
  }

  async function handleClearAll() {
    if (savedZoops.length === 0) return;
    setSavedZoops([]);
    await fetch("/api/bookmarks", { method: "DELETE" }).catch(() => {});
  }

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to home"
              className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors lg:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="text-lg font-bold tracking-tight text-text-primary">Bookmarks</h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-subtle border border-border text-muted">
              {savedZoops.length} saved
            </span>
          </div>

          <button
            type="button"
            onClick={handleClearAll}
            disabled={savedZoops.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-subtle border border-border text-text-primary hover:border-text-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-muted" />
            Clear all
          </button>
        </div>

        {/* Search Bookmarks */}
        <div className="px-4 pb-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your saved zoop..."
              aria-label="Search bookmarks"
              className="w-full pl-10 pr-9 py-2 rounded-full bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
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

        {/* Filter Tabs */}
        <nav aria-label="Bookmark filters" className="flex items-center px-2 overflow-x-auto">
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

      {loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading bookmarks...
        </div>
      ) : filteredZoops.length > 0 ? (
        <div className="divide-y divide-border">
          {filteredZoops.map((zoop) => (
            <div key={zoop.id} className="p-4">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-[11px] font-medium text-muted flex items-center gap-1">
                  <Bookmark className="w-3 h-3 text-accent fill-current" />
                  Saved privately
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveOne(zoop.id)}
                  className="text-xs font-medium text-muted hover:text-accent transition-colors cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <ZoopCard zoop={zoop} />
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto mb-3 text-text-muted">
            <Bookmark className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-text-primary">
            {savedZoops.length === 0 ? "Save Zoop for later" : "No matching bookmarks"}
          </p>
          <p className="text-xs text-muted mt-1 max-w-xs mx-auto leading-relaxed">
            {savedZoops.length === 0
              ? "Tap the bookmark icon on any zoop to save it privately here."
              : "Try clearing your search or switching card-type filters."}
          </p>
          {savedZoops.length === 0 ? (
            <Link
              href="/explore"
              className="inline-block mt-4 px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover transition-colors"
            >
              Browse Explore
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveTab("all");
              }}
              className="mt-4 px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
